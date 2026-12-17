from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from limiter import limiter
from slowapi.middleware import SlowAPIMiddleware
from routers.auth import router as auth_router
from routers.users import router as users_router
from routers.tasks import router as tasks_router
from routers.projects import router as projects_router

app = FastAPI(title="Relay Backend")


app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

origins = [
    "http://localhost:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(tasks_router)
app.include_router(projects_router)
@app.get("/")
def read_root():
    return "Backend läuft!"