from PIL import Image, ImageOps    # add ImageOps to your existing import line
import math

def resize_for_klein(input_path, output_path):
    img = Image.open(input_path)
    img = ImageOps.exif_transpose(img)   # reads the note and rotates the pixels properly
    img = img.convert("RGB")

    width, height = img.size
    area = width * height

    target_area = 1024 * 1024

    scale = math.sqrt(target_area / area)

    new_width = round(width * scale / 16) * 16
    new_height = round(height * scale /16) * 16

    small = img.resize((new_width, new_height), resample=Image.LANCZOS)
    small.save(output_path, quality=95)
    return new_width, new_height

if __name__ == "__main__":
    w, h = resize_for_klein("Test2.jpg", "Test2_resized.jpg")
    print(w, h)


