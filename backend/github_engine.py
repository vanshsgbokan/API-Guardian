import re
import json
import httpx
import yaml

from urllib.parse import quote
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(
    prefix="/github",
    tags=["GitHub Integration"]
)

MAX_FILE_SIZE = 1024 * 1024


class GitHubImportRequest(BaseModel):
    repository: str = Field(max_length=300)
    file_path: str = Field(max_length=500)
    old_branch: str = Field(default="main", max_length=200)
    new_branch: str = Field(default="develop", max_length=200)


def parse_repository(repository):

    repository = repository.strip().rstrip("/")

    match = re.fullmatch(
        r"https://github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)",
        repository
    )

    if not match:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid GitHub repository URL."
        )

    owner, repo = match.groups()

    if repo.endswith(".git"):
        repo = repo[:-4]

    if owner in (".", "..") or repo in ("", ".", ".."):
        raise HTTPException(
            status_code=400,
            detail="Invalid repository."
        )

    return owner, repo


async def fetch_specification(owner, repo, branch, file_path):

    parts = file_path.split("/")

    if any(part in ("", ".", "..") for part in parts):
        raise HTTPException(
            status_code=400,
            detail="Invalid API file path."
        )

    if not branch.strip():
        raise HTTPException(
            status_code=400,
            detail="Branch cannot be empty."
        )

    if not file_path.lower().endswith(
        (".json", ".yaml", ".yml")
    ):
        raise HTTPException(
            status_code=400,
            detail="Only JSON and YAML files are supported."
        )

    url = (
        "https://api.github.com/repos/"
        f"{quote(owner, safe='')}/"
        f"{quote(repo, safe='')}/contents/"
        f"{quote(file_path, safe='/')}"
    )

    headers = {
        "Accept": "application/vnd.github.raw+json",
        "User-Agent": "API-Guardian"
    }

    github_token = os.getenv("GITHUB_TOKEN", "").strip()

    if github_token:
        headers["Authorization"] = f"Bearer {github_token}"

    try:
        async with httpx.AsyncClient(
            timeout=20.0,
            follow_redirects=False
        ) as client:

            async with client.stream(
                "GET",
                url,
                headers=headers,
                params={"ref": branch}
            ) as response:

                if response.status_code == 404:
                    raise HTTPException(
                        status_code=404,
                        detail=f"Repository, branch or file not found: {branch}"
                    )

                if response.status_code in (403, 429):
                    raise HTTPException(
                        status_code=429,
                        detail="GitHub access denied or rate limit reached."
                    )

                if response.status_code != 200:
                    raise HTTPException(
                        status_code=502,
                        detail="Unable to retrieve GitHub file."
                    )

                content = bytearray()

                async for chunk in response.aiter_bytes():

                    content.extend(chunk)

                    if len(content) > MAX_FILE_SIZE:
                        raise HTTPException(
                            status_code=413,
                            detail="API file exceeds the 1 MB limit."
                        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Unable to connect to GitHub."
        )

    try:
        text = content.decode("utf-8-sig")

        if file_path.lower().endswith(".json"):
            specification = json.loads(text)
        else:
            depth = 0
            nodes = 0
            for event in yaml.parse(text):
                nodes += 1
                if isinstance(event, yaml.events.AliasEvent):
                    raise ValueError("YAML aliases are not supported.")
                if isinstance(event, (yaml.events.MappingStartEvent, yaml.events.SequenceStartEvent)):
                    depth += 1
                elif isinstance(event, (yaml.events.MappingEndEvent, yaml.events.SequenceEndEvent)):
                    depth -= 1
                if depth > 50 or nodes > 50000:
                    raise ValueError("YAML complexity limit exceeded.")
            specification = yaml.safe_load(text)

        # Reject recursive YAML and non-JSON-compatible data.
        json.dumps(specification, allow_nan=False)

    except (ValueError, TypeError, yaml.YAMLError, RecursionError):
        raise HTTPException(
            status_code=400,
            detail="Invalid JSON or YAML specification."
        )

    if not isinstance(specification, dict):
        raise HTTPException(
            status_code=400,
            detail="API specification must be an object."
        )

    version = specification.get("openapi", "")

    if not isinstance(version, str) or not version.startswith("3."):
        raise HTTPException(
            status_code=400,
            detail="Only OpenAPI 3.x specifications are supported."
        )

    if not isinstance(specification.get("paths"), dict):
        raise HTTPException(
            status_code=400,
            detail="OpenAPI paths are missing or invalid."
        )

    return specification


@router.get("/status")
def github_status():

    return {
        "status": "ready",
        "engine": "GitHub Integration",
        "repositories": "public",
        "formats": ["JSON", "YAML"]
    }


@router.post("/import")
async def import_github(request: GitHubImportRequest):

    owner, repo = parse_repository(
        request.repository
    )

    old_api = await fetch_specification(
        owner,
        repo,
        request.old_branch,
        request.file_path
    )

    new_api = await fetch_specification(
        owner,
        repo,
        request.new_branch,
        request.file_path
    )

    return {
        "success": True,
        "repository": f"{owner}/{repo}",
        "file_path": request.file_path,
        "old_branch": request.old_branch,
        "new_branch": request.new_branch,
        "old_api": old_api,
        "new_api": new_api
    }

