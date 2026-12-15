"""Domain constants for obstacle detection, camera geometry, and input limits."""

# Known object widths in centimeters
KNOWN_OBJECTS: dict[str, int] = {
    "person": 50,
    "chair": 45,
    "door": 90,
    "table": 120,
    "car": 180,
    "window": 100,
    "stairs": 120,
    "bookshelf": 90,
}

# Normalized horizontal frame zones
ZONES: dict[str, tuple[float, float]] = {
    "far_left": (0.0, 0.2),
    "left": (0.2, 0.4),
    "center": (0.4, 0.6),
    "right": (0.6, 0.8),
    "far_right": (0.8, 1.0),
}

# Camera & obstacle detection parameters
FOCAL_LENGTH = 700
CAMERA_HEIGHT = 120
MIN_OBSTACLE_AREA = 500
REFERENCE_OBJECT_WIDTH_CM = 50

# Safety & payload limits
MAX_REQUEST_BYTES = 8 * 1024 * 1024  # 8 MiB HTTP body limit
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MiB decoded limit
MAX_BASE64_CHARS = 7_000_000
MAX_IMAGE_DIMENSION = 4096
MAX_SPEAK_TEXT_LENGTH = 1000
ALLOWED_DATA_URL_PREFIXES: tuple[str, ...] = (
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/png;base64,",
    "data:image/webp;base64,",
    "data:image/bmp;base64,",
)
