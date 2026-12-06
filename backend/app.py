import os
from fastapi import Depends
from auth import get_current_user
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any
from database import save_analysis, get_history, delete_analysis

app = FastAPI(
    title="API Guardian",
    version="3.0.0",
    description="Advanced API Compatibility Analyzer"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv("FRONTEND_ORIGINS", "").split(",")
        if origin.strip()
    ],
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):517[0-9]" if os.getenv("APP_ENV") != "production" else None,
    allow_methods=["*"],
    allow_headers=["*"]
)

class CompareRequest(BaseModel):
    old_api: dict[str, Any]
    new_api: dict[str, Any]

METHODS = (
    "get", "post", "put", "patch",
    "delete", "head", "options", "trace"
)

def obj(value):
    return value if isinstance(value, dict) else {}

def arr(value):
    return value if isinstance(value, list) else []

def resolve_ref(schema, document):
    schema = obj(schema)
    seen = set()

    while "$ref" in schema:
        ref = schema["$ref"]

        if not isinstance(ref, str):
            break

        if not ref.startswith("#/") or ref in seen:
            break

        seen.add(ref)
        current = document

        for part in ref[2:].split("/"):
            part = part.replace("~1", "/").replace("~0", "~")

            if not isinstance(current, dict):
                return schema

            current = current.get(part)

        if not isinstance(current, dict):
            return schema

        schema = current

    return schema


def compare_schemas(
    old, new, old_doc, new_doc,
    location, add, mode="request",
    visited=None, depth=0
):
    if depth > 50:
        return

    old = resolve_ref(old, old_doc)
    new = resolve_ref(new, new_doc)

    if visited is None:
        visited = set()

    pair = (id(old), id(new))

    if pair in visited:
        return

    visited = visited | {pair}

    old_type = old.get("type")
    new_type = new.get("type")

    if old_type and new_type and old_type != new_type:
        add(
            "HIGH",
            f"Data type changed: {location} "
            f"({old_type} -> {new_type})"
        )

    old_props = obj(old.get("properties"))
    new_props = obj(new.get("properties"))

    old_required = {
        x for x in arr(old.get("required"))
        if isinstance(x, str)
    }

    new_required = {
        x for x in arr(new.get("required"))
        if isinstance(x, str)
    }

    for name in old_props:

        if name not in new_props:
            if mode == "response":
                add(
                    "HIGH",
                    f"Response property removed: {location}.{name}"
                )
            else:
                add(
                    "MEDIUM",
                    f"Request property removed: {location}.{name}"
                )

        else:
            compare_schemas(
                old_props[name],
                new_props[name],
                old_doc,
                new_doc,
                f"{location}.{name}",
                add,
                mode,
                visited,
                depth + 1
            )

    if mode == "request":
        for name in sorted(new_required - old_required):
            add(
                "HIGH",
                f"New required request property: {location}.{name}"
            )

    if mode == "response":
        for name in sorted(old_required - new_required):
            if name in new_props:
                add(
                    "HIGH",
                    f"Response property no longer guaranteed: "
                    f"{location}.{name}"
                )

    old_enum = old.get("enum")
    new_enum = new.get("enum")

    if isinstance(old_enum, list) and isinstance(new_enum, list):

        if mode == "request":
            for value in old_enum:
                if value not in new_enum:
                    add(
                        "HIGH",
                        f"Accepted enum value removed: "
                        f"{location} ({value})"
                    )

        else:
            for value in new_enum:
                if value not in old_enum:
                    add(
                        "HIGH",
                        f"New response enum value: "
                        f"{location} ({value})"
                    )

    elif mode == "request" and isinstance(new_enum, list):
        add("HIGH", f"New enum restriction: {location}")

    elif mode == "response" and isinstance(old_enum, list):
        add("HIGH", f"Response enum restriction removed: {location}")

    if isinstance(old.get("items"), dict) and isinstance(
        new.get("items"), dict
    ):
        compare_schemas(
            old["items"],
            new["items"],
            old_doc,
            new_doc,
            f"{location}[]",
            add,
            mode,
            visited,
            depth + 1
        )


def compare_parameters(
    old_params, new_params,
    old_doc, new_doc, location, add
):
    def index(params, document):
        result = {}

        for param in params:
            param = resolve_ref(param, document)

            name = param.get("name")
            position = param.get("in")

            if isinstance(name, str) and isinstance(position, str):
                result[(name, position)] = param

        return result

    old_map = index(old_params, old_doc)
    new_map = index(new_params, new_doc)

    for key, old_param in old_map.items():

        name, position = key

        if key not in new_map:
            add(
                "MEDIUM",
                f"Parameter removed: {location} ({position}: {name})"
            )
            continue

        new_param = new_map[key]

        if (
            not old_param.get("required", False)
            and new_param.get("required", False)
        ):
            add(
                "HIGH",
                f"Parameter became required: {location} ({name})"
            )

        compare_schemas(
            old_param.get("schema", {}),
            new_param.get("schema", {}),
            old_doc,
            new_doc,
            f"{location} parameter {name}",
            add
        )

    for key, param in new_map.items():
        if key not in old_map and param.get("required", False):
            add(
                "HIGH",
                f"New required parameter: {location} ({key[0]})"
            )


def compare_content(
    old_content, new_content,
    old_doc, new_doc, location, add, mode
):
    old_content = obj(old_content)
    new_content = obj(new_content)

    for media_type, old_media in old_content.items():

        if media_type not in new_content:
            add(
                "HIGH",
                f"Content type removed: {location} ({media_type})"
            )
            continue

        compare_schemas(
            obj(old_media).get("schema", {}),
            obj(new_content[media_type]).get("schema", {}),
            old_doc,
            new_doc,
            f"{location} ({media_type})",
            add,
            mode
        )


@app.get("/")
def home():
    return {
        "message": "API Guardian Advanced Engine Running",
        "version": "3.0.0",
        "status": "online"
    }


@app.post("/compare")
def compare_apis(request: CompareRequest, user=Depends(get_current_user), save_history: bool = True):

    old = request.old_api
    new = request.new_api

    for document in (old, new):
        version = document.get("openapi")

        if not isinstance(version, str) or not version.startswith("3."):
            raise HTTPException(
                status_code=400,
                detail="Both documents must use OpenAPI 3.x"
            )

        if not isinstance(document.get("paths"), dict):
            raise HTTPException(
                status_code=400,
                detail="Both documents require a paths object"
            )

    old_paths = old["paths"]
    new_paths = new["paths"]

    changes = []

    def add(severity, message):
        change = {
            "type": "breaking",
            "severity": severity,
            "message": message
        }

        if change not in changes:
            changes.append(change)

    for path, old_item in old_paths.items():

        if path not in new_paths:
            add("CRITICAL", f"Endpoint removed: {path}")
            continue

        old_item = resolve_ref(old_item, old)
        new_item = resolve_ref(new_paths[path], new)

        for method in METHODS:

            if method not in old_item:
                continue

            location = f"{method.upper()} {path}"

            if method not in new_item:
                add(
                    "CRITICAL",
                    f"HTTP method removed: {location}"
                )
                continue

            old_op = obj(old_item[method])
            new_op = obj(new_item[method])

            compare_parameters(
                arr(old_item.get("parameters"))
                + arr(old_op.get("parameters")),
                arr(new_item.get("parameters"))
                + arr(new_op.get("parameters")),
                old,
                new,
                location,
                add
            )

            old_body = resolve_ref(
                old_op.get("requestBody", {}), old
            )

            new_body = resolve_ref(
                new_op.get("requestBody", {}), new
            )

            if old_body and not new_body:
                add("HIGH", f"Request body removed: {location}")

            if (
                not old_body.get("required", False)
                and new_body.get("required", False)
            ):
                add(
                    "HIGH",
                    f"Request body became required: {location}"
                )

            if old_body and new_body:
                compare_content(
                    old_body.get("content"),
                    new_body.get("content"),
                    old,
                    new,
                    f"{location} request",
                    add,
                    "request"
                )

            old_responses = obj(old_op.get("responses"))
            new_responses = obj(new_op.get("responses"))

            for status, old_response in old_responses.items():

                if status not in new_responses:
                    add(
                        "HIGH",
                        f"Response status removed: {location} ({status})"
                    )
                    continue

                old_response = resolve_ref(old_response, old)

                new_response = resolve_ref(
                    new_responses[status], new
                )

                compare_content(
                    old_response.get("content"),
                    new_response.get("content"),
                    old,
                    new,
                    f"{location} response {status}",
                    add,
                    "response"
                )

    weights = {
        "CRITICAL": 30,
        "HIGH": 15,
        "MEDIUM": 5
    }

    risk_score = min(
        sum(weights.get(c["severity"], 0) for c in changes),
        100
    )

    risk_level = (
        "HIGH" if risk_score >= 60
        else "MEDIUM" if risk_score >= 20
        else "LOW"
    )

    result = {
        "changes": changes,
        "breakingChanges": len(changes),
        "riskScore": risk_score,
        "riskLevel": risk_level
    }

    if save_history:
        result["analysisId"] = save_analysis(result, user["id"])

    return result


@app.get("/history")
def analysis_history(user=Depends(get_current_user)):
    history = get_history(user["id"])

    return {
        "total": len(history),
        "history": history
    }


@app.delete("/history/{analysis_id}")
def remove_history(analysis_id: int, user=Depends(get_current_user)):

    if not delete_analysis(analysis_id, user["id"]):
        raise HTTPException(
            status_code=404,
            detail="Analysis not found"
        )

    return {
        "message": "Analysis deleted successfully",
        "id": analysis_id
    }


# GUARDIAN AI INTEGRATION

from ai_engine import router as ai_router

app.include_router(ai_router, dependencies=[Depends(get_current_user)])


# USER AUTHENTICATION

from auth import router as auth_router

app.include_router(auth_router)



from github_engine import router as github_router

app.include_router(
    github_router,
    dependencies=[Depends(get_current_user)]
)

from monitoring_engine import router as monitoring_router

app.include_router(monitoring_router)


from monitoring_scheduler import start_scheduler, stop_scheduler


def scheduled_comparison(old_api, new_api, user_id):

    request = CompareRequest(
        old_api=old_api,
        new_api=new_api
    )

    return compare_apis(
        request,
        user={"id": user_id},
        save_history=False
    )


@app.on_event("startup")
async def start_monitoring():

    start_scheduler(scheduled_comparison)


@app.on_event("shutdown")
async def stop_monitoring():

    stop_scheduler()

