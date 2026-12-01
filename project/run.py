"""Application entrypoint for running the FastAPI server with Uvicorn."""

import uvicorn

from app.core.settings import get_settings


def main() -> None:
    """Start the Uvicorn server using configured host, port, and reload settings."""
    settings = get_settings()
    browser_host = "127.0.0.1" if settings.host == "0.0.0.0" else settings.host
    print(f"Open in browser: http://{browser_host}:{settings.port}")
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
    )


if __name__ == "__main__":
    main()
