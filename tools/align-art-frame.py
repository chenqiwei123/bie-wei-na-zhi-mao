# -*- coding: utf-8 -*-
"""把一张新原画对齐到已有帧的构图（同一机位、同一缩放基准）。

为什么需要：
  tools/build-art.py 的缩放基准是「第一帧整图高度」（CAT_H / idle 高度），
  不是按内容裁剪。所以新画的帧如果留白不同，进图集后猫会明显偏大/偏小。
  这个脚本把新帧里"猫的包围盒"缩放到参考帧包围盒的高度，并把底边中点对齐，
  再把结果贴回同尺寸白底画布 —— 之后 build-art.py 照常抠图、拼图集即可。

用法：
  python tools/align-art-frame.py <参考帧.png> <新帧.png> <输出.png>
"""
import sys

from PIL import Image, ImageFilter

TOL = 238


def bbox_nonwhite(im):
    """内容包围盒。带 alpha 的原画（透明底）直接用 alpha，白底图才用近白判定。
    早期版本一律按白底判：透明底的 RGB 是黑的，会被认成"整张都有内容"，
    包围盒直接等于整幅，缩放系数算成 1.3 倍，新帧会被放大并裁掉头顶。"""
    if im.mode in ("RGBA", "LA"):
        a = im.convert("RGBA").split()[3].point(lambda v: 255 if v > 40 else 0)
        # 原画边缘常有一两个孤立半透明像素，会把包围盒撑到整幅；先腐蚀 5x5 去掉它们
        a = a.filter(ImageFilter.MinFilter(5))
        bb = a.getbbox()
        return bb or (0, 0, im.size[0], im.size[1])
    im = im.convert("RGB")
    px = im.load()
    W, H = im.size
    minx, miny, maxx, maxy = W, H, -1, -1
    for y in range(H):
        for x in range(W):
            r, g, b = px[x, y]
            if not (r >= TOL and g >= TOL and b >= TOL and (max(r, g, b) - min(r, g, b)) <= 14):
                if x < minx:
                    minx = x
                if x > maxx:
                    maxx = x
                if y < miny:
                    miny = y
                if y > maxy:
                    maxy = y
    if maxx < 0:
        return (0, 0, W, H)
    return (minx, miny, maxx + 1, maxy + 1)


def main():
    ref_p, new_p, out_p = sys.argv[1], sys.argv[2], sys.argv[3]
    extra = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
    ref = Image.open(ref_p).convert("RGB")
    new = Image.open(new_p).convert("RGB")
    rb = bbox_nonwhite(Image.open(ref_p))
    nb = bbox_nonwhite(Image.open(new_p))
    rw, rh = rb[2] - rb[0], rb[3] - rb[1]
    nw, nh = nb[2] - nb[0], nb[3] - nb[1]
    k = rh / float(nh) * extra
    crop = new.crop(nb)
    tw, th = max(1, int(round(nw * k))), max(1, int(round(nh * k)))
    crop = crop.resize((tw, th), Image.LANCZOS)
    ref_cx = (rb[0] + rb[2]) / 2.0
    px = int(round(ref_cx - tw / 2.0))
    py = int(round(rb[3] - th))
    canvas = Image.new("RGBA", ref.size, (255, 255, 255, 255))
    canvas.paste(crop, (px, py))
    canvas.save(out_p)
    print("ref bbox=%s  new bbox=%s  k=%.4f  paste=(%d,%d) %dx%d" % (rb, nb, k, px, py, tw, th))


if __name__ == "__main__":
    main()
