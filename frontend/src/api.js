let accessToken = null;

export function setAccessToken(token) {
    accessToken = token;
}

export function clearAccessToken() {
    accessToken = null;
}

export async function apiFetch(url, options = {}) {
    const headers = new Headers(options.headers || {});

    if (accessToken) {
        headers.set(
            "Authorization",
            `Bearer ${accessToken}`
        );
    }

    const response = await fetch(url, {
        ...options,
        headers
    });

    if (response.status === 401) {
        clearAccessToken();

        window.dispatchEvent(
            new Event("guardian-session-expired")
        );
    }

    return response;
}
