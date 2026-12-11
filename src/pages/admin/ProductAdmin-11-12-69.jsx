import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listProducts, deleteProduct } from "../../api/adminApi";
import AdminTable from "../../components/admin/AdminTable";
import useEcomStore from "../../store/eom-store";

/* ---------- 2) รูปสินค้า + hover แสดงภาพตัวอย่าง ---------- */
const ThumbnailHover = ({ src, title, onClick }) => {
  const [pos, setPos] = useState(null);

  if (!src) return <span>-</span>;

  const handleMove = (e) => {
    // กันพรีวิวล้นขอบจอ
    const previewSize = 260;
    const x = Math.min(e.clientX + 16, window.innerWidth - previewSize - 8);
    const y = Math.min(e.clientY + 16, window.innerHeight - previewSize - 8);
    setPos({ x, y });
  };

  return (
    <>
      <img
        src={src}
        alt={title || ""}
        onClick={onClick}
        onMouseMove={handleMove}
        onMouseLeave={() => setPos(null)}
        className="h-10 w-10 object-cover rounded cursor-pointer hover:ring-2 hover:ring-[#003b6e]"
      />
      {pos && (
        <div
          className="fixed z-[60] pointer-events-none bg-white border border-gray-200 rounded-lg shadow-xl p-1"
          style={{ left: pos.x, top: pos.y }}
        >
          <img src={src} alt="" className="w-60 h-60 object-contain rounded" />
        </div>
      )}
    </>
  );
};

/* ---------- 3) Popup รายละเอียดสินค้า ---------- */
const ProductDetailModal = ({ product, onClose }) => {
  useEffect(() => {
    if (!product) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, onClose]);

  if (!product) return null;

  const images = product.images?.length
    ? product.images.map((img) => (typeof img === "string" ? img : img.url))
    : product.thumbnail
    ? [product.thumbnail]
    : [];

  const Row = ({ label, value }) => (
    <div className="flex py-2 border-b border-gray-100 text-sm">
      <span className="w-32 shrink-0 text-gray-500">{label}</span>
      <span className="text-gray-800 break-words">{value ?? "-"}</span>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-lg font-bold text-[#003b6e]">รายละเอียดสินค้า</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 text-2xl leading-none"
            aria-label="ปิด"
          >
            ×
          </button>
        </div>

        <div className="p-6">
          {images.length > 0 && (
            <div className="flex gap-2 overflow-x-auto mb-4">
              {images.map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt=""
                  className="h-40 w-40 object-cover rounded-lg border shrink-0"
                />
              ))}
            </div>
          )}

          <h3 className="text-xl font-semibold mb-2">{product.title}</h3>

          <Row label="หมวดหมู่" value={product.category?.name} />
          <Row label="หมวดหมู่ย่อย" value={product.subcategory?.title} />
          {product.price != null && (
            <Row label="ราคา" value={Number(product.price).toLocaleString() + " บาท"} />
          )}
          {product.stock != null && <Row label="คงเหลือ" value={product.stock} />}
          <Row label="รายละเอียด" value={product.description} />
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border hover:bg-gray-50"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- หน้าหลัก ---------- */
const ProductAdmin = () => {
  const hasPermission = useEcomStore((state) => state.hasPermission);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all"); // 1) filter
  const [detail, setDetail] = useState(null); // 3) popup

  const load = () =>
    listProducts(500)
      .then(setProducts)
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id) => {
    if (!confirm("ลบสินค้านี้?")) return;
    try {
      await deleteProduct(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  // 1) สร้างรายการหมวดหมู่จากสินค้าที่มี (ไม่ซ้ำ)
  const categories = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      if (p.category?.id != null) map.set(p.category.id, p.category.name);
    });
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "all") return products;
    return products.filter((p) => String(p.category?.id) === String(selectedCategory));
  }, [products, selectedCategory]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#003b6e]">จัดการสินค้า</h1>
        {hasPermission("product.create") && (
          <Link
            to="/admin/products/new"
            className="bg-[#003b6e] text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-800"
          >
            + เพิ่มสินค้า
          </Link>
        )}
      </div>

      {/* 1) Dropdown เลือกหมวดหมู่ */}
      <div className="flex items-center gap-3 mb-4">
        <label className="text-sm text-gray-600">หมวดหมู่:</label>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#003b6e]"
        >
          <option value="all">ทั้งหมด ({products.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <span className="text-xs text-gray-400">
          แสดง {filteredProducts.length} รายการ
        </span>
      </div>

      {error && <p className="text-red-500 mb-4">{error}</p>}

      <AdminTable
        columns={[
          {
            key: "thumbnail",
            label: "รูป",
            render: (row) => (
              <ThumbnailHover
                src={row.thumbnail}
                title={row.title}
                onClick={() => setDetail(row)}
              />
            ),
          },
          {
            key: "title",
            label: "ชื่อสินค้า",
            render: (row) => (
              <button
                onClick={() => setDetail(row)}
                className="text-left text-[#003b6e] hover:underline"
              >
                {row.title}
              </button>
            ),
          },
          { key: "category", label: "หมวดหมู่", render: (row) => row.category?.name || "-" },
          {
            key: "subcategory",
            label: "หมวดหมู่ย่อย",
            render: (row) => row.subcategory?.title || "-",
          },
          {
            key: "actions",
            label: "",
            render: (row) => (
              <div className="flex gap-3">
                {hasPermission("product.edit") && (
                  <Link
                    to={`/admin/products/${row.id}/edit`}
                    className="text-[#003b6e] text-xs hover:underline"
                  >
                    แก้ไข
                  </Link>
                )}
                {hasPermission("product.delete") && (
                  <button
                    onClick={() => handleDelete(row.id)}
                    className="text-red-500 text-xs hover:underline"
                  >
                    ลบ
                  </button>
                )}
              </div>
            ),
          },
        ]}
        rows={filteredProducts}
      />

      <ProductDetailModal product={detail} onClose={() => setDetail(null)} />
    </div>
  );
};

export default ProductAdmin;
