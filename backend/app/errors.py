from fastapi import HTTPException


class ApiException(HTTPException):
    """HTTP error carrying a Route 53-style error code (e.g. InvalidChangeBatch)."""

    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(status_code=status_code, detail={"code": code, "message": message})


def not_found(what: str, ident: str) -> ApiException:
    return ApiException(404, f"NoSuch{what.replace(' ', '')}", f"No {what.lower()} found with ID: {ident}")


def invalid(message: str, code: str = "InvalidInput") -> ApiException:
    return ApiException(400, code, message)


def conflict(message: str, code: str) -> ApiException:
    return ApiException(409, code, message)
