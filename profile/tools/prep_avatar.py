"""One-off: turn a photo into profile/avatar.png (background removed, face crop, local contrast).
Needs: pip install "rembg[cpu]" opencv-python-headless pillow
Usage: python profile/tools/prep_avatar.py photo.png X Y SIZE   (crop box in the original photo's pixels)"""
import sys, cv2, numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session

src, x, y, s = sys.argv[1], *map(int, sys.argv[2:5])
cut = remove(Image.open(src).convert("RGB"), session=new_session("u2net_human_seg"))
im = cut.crop((x, y, x + s, y + s)).resize((720, 720), Image.LANCZOS)
alpha = np.array(im.getchannel("A").filter(ImageFilter.MinFilter(11)))
lab = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2LAB)
L = (np.power(lab[..., 0] / 255.0, 0.8) * 255).astype(np.uint8)      # lift shadows
L = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8)).apply(L)       # local contrast
L = cv2.addWeighted(L, 1.8, cv2.GaussianBlur(L, (0, 0), 6), -0.8, 0)   # keep eyes and mouth crisp
lab[..., 0] = L
out = Image.fromarray(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)).convert("RGBA")
out.putalpha(Image.fromarray(alpha))
out.save("profile/avatar.png")
print("wrote profile/avatar.png")
