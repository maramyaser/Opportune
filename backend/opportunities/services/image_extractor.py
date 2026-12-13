
import io
import warnings

from PIL import Image, ImageOps, UnidentifiedImageError


MAX_IMAGE_SIZE = 5 * 1024 * 1024
MAX_IMAGE_DIMENSION = 2048
MAX_IMAGE_PIXELS = 25_000_000

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageExtractionError(Exception):
    pass


def prepare_image(uploaded_file):
    """
    Validate and preprocess an uploaded opportunity image.

    Returns normalized image bytes and MIME type.
    """

    if uploaded_file is None:
        raise ImageExtractionError("Please upload an image.")

    if uploaded_file.size == 0:
        raise ImageExtractionError("The uploaded image is empty.")

    if uploaded_file.size > MAX_IMAGE_SIZE:
        raise ImageExtractionError(
            "The image must be smaller than 5 MB."
        )

    uploaded_file.seek(0)
    image_bytes = uploaded_file.read(MAX_IMAGE_SIZE + 1)

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise ImageExtractionError(
            "The image must be smaller than 5 MB."
        )

    try:
        with warnings.catch_warnings():
            warnings.simplefilter(
                "error", Image.DecompressionBombWarning
            )

            # Validate actual image contents.
            with Image.open(io.BytesIO(image_bytes)) as image:

                if image.format not in ALLOWED_FORMATS:
                    raise ImageExtractionError(
                        "Only JPEG, PNG and WEBP images are supported."
                    )

                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise ImageExtractionError(
                        "The image resolution is too large."
                    )

                if getattr(image, "is_animated", False):
                    raise ImageExtractionError(
                        "Animated images are not supported."
                    )

                image.verify()

            # Reopen after verification.
            with Image.open(io.BytesIO(image_bytes)) as image:

                # Correct camera orientation.
                image = ImageOps.exif_transpose(image)

                # Reduce large images while preserving proportions.
                image.thumbnail(
                    (MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION),
                    Image.Resampling.LANCZOS,
                )

                # Replace transparent backgrounds with white.
                rgba = image.convert("RGBA")
                background = Image.new(
                    "RGB", rgba.size, "white"
                )
                background.paste(
                    rgba, mask=rgba.getchannel("A")
                )

                # Re-encode without original metadata.
                output = io.BytesIO()

                background.save(
                    output,
                    format="JPEG",
                    quality=95,
                )

                return {
                    "image_bytes": output.getvalue(),
                    "mime_type": "image/jpeg",
                }

    except ImageExtractionError:
        raise

    except (
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ) as exc:
        raise ImageExtractionError(
            "The image resolution is too large."
        ) from exc

    except (
        UnidentifiedImageError,
        OSError,
        ValueError,
        SyntaxError,
    ) as exc:
        raise ImageExtractionError(
            "The uploaded file is not a valid image."
        ) from exc
