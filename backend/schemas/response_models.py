from pydantic import BaseModel, Field

class RegisterResponse(BaseModel):
    message: str = Field(..., example="Registrierung erfolgreich")
    email: str = Field(..., example="user@example.com")

class LoginResponse(BaseModel):
    access_token: str = Field(..., example="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...")
    token_type: str = Field(default="bearer", example="bearer")

class MeResponse(BaseModel):
    user_id: int = Field(..., example=1)
    email: str = Field(..., example="user@example.com")
    is_admin: bool = Field(..., example=False)