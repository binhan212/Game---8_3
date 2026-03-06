# Images Folder

Thư mục chứa ảnh minh họa cho giải thưởng.

## Cách sử dụng

Đặt ảnh vào thư mục này và tham chiếu trong `prizes.js`:

```javascript
{
  id: 1,
  name: "Giải A",
  description: "Mô tả giải A",
  image: "images/giai-a.png",   // ← đường dẫn tương đối
  probability: 5
}
```

Nếu không có ảnh, sử dụng emoji thay thế (VD: `"🎁"`, `"📱"`, `"🎧"`).

## Định dạng hỗ trợ

- PNG, JPG, JPEG, GIF, SVG, WebP
- Kích thước khuyến nghị: 200x200px
