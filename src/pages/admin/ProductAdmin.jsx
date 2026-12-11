import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listProducts, deleteProduct } from "../../api/adminApi";
import AdminTable from "../../components/admin/AdminTable";
import useEcomStore from "../../store/eom-store";

const PAGE_SIZE = 50;

/* ---------- รูปสินค้า + hover แสดงภาพตัวอย่าง ---------- */
const ThumbnailHover = ({ src, title, onClick }) => {
  const [pos, setPos] = useState(null);

  if (!src) return <span>-</span>;

  const handleMove = (e) => {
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

/* ---------- Popup รายละเอียดสินค้า ---------- */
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

          <Row label="Model" value={product.slug} />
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

/* ---------- Pagination แบบตัวเลข ---------- */
const getPageItems = (current, total) => {
  // แสดง: 1 ... (current-1) current (current+1) ... total
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const items = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push("...");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < total - 1) items.push("...");
  items.push(total);
  return items;
};

const Pagination = ({ page, totalPages, onChange }) => {
  if (totalPages <= 1) return null;

  const btn =
    "min-w-[36px] h-9 px-2 rounded-lg border text-sm transition-colors";

  return (
    <div className="flex items-center justify-center gap-1 mt-6 flex-wrap">
      <button
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        className={`${btn} border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        ‹
      </button>

      {getPageItems(page, totalPages).map((item, i) =>
        item === "..." ? (
          <span key={`dots-${i}`} className="px-1 text-gray-400">
            …
          </span>
        ) : (
          <button
            key={item}
            onClick={() => onChange(item)}
            className={`${btn} ${
              item === page
                ? "bg-[#003b6e] text-white border-[#003b6e]"
                : "border-gray-300 hover:bg-gray-50"
            }`}
          >
            {item}
          </button>
        )
      )}

      <button
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        className={`${btn} border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        ›
      </button>
    </div>
  );
};

/* ---------- หน้าหลัก ---------- */
const ProductAdmin = () => {
  const hasPermission = useEcomStore((state) => state.hasPermission);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchTitle, setSearchTitle] = useState("");
  const [searchSlug, setSearchSlug] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  const load = () =>
    listProducts(500)
      .then(setProducts)
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  // เปลี่ยนตัวกรอง/คำค้นหา → กลับไปหน้า 1
  useEffect(() => {
    setPage(1);
  }, [selectedCategory, searchTitle, searchSlug]);

  const handleDelete = async (id) => {
    if (!confirm("ลบสินค้านี้?")) return;
    try {
      await deleteProduct(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const categories = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      if (p.category?.id != null) map.set(p.category.id, p.category.name);
    });
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [products]);

  // กรอง: หมวดหมู่ + ชื่อสินค้า + slug
  const filteredProducts = useMemo(() => {
    const t = searchTitle.trim().toLowerCase();
    const s = searchSlug.trim().toLowerCase();

    return products.filter((p) => {
      if (
        selectedCategory !== "all" &&
        String(p.category?.id) !== String(selectedCategory)
      )
        return false;
      if (t && !(p.title || "").toLowerCase().includes(t)) return false;
      if (s && !(p.slug || "").toLowerCase().includes(s)) return false;
      return true;
    });
  }, [products, selectedCategory, searchTitle, searchSlug]);

  // แบ่งหน้า
  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedProducts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredProducts.slice(start, start + PAGE_SIZE);
  }, [filteredProducts, currentPage]);

  const startItem = filteredProducts.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(currentPage * PAGE_SIZE, filteredProducts.length);

  const hasFilter = selectedCategory !== "all" || searchTitle || searchSlug;
  const clearFilters = () => {
    setSelectedCategory("all");
    setSearchTitle("");
    setSearchSlug("");
  };

  const inputCls =
    "border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#003b6e]";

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

      {/* ตัวกรอง + ค้นหา */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className={inputCls}
        >
          <option value="all">ทุกหมวดหมู่ ({products.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={searchTitle}
          onChange={(e) => setSearchTitle(e.target.value)}
          placeholder="ค้นหาชื่อสินค้า..."
          className={`${inputCls} w-56`}
        />

        <input
          type="text"
          value={searchSlug}
          onChange={(e) => setSearchSlug(e.target.value)}
          placeholder="ค้นหา Model (Slug)..."
          className={`${inputCls} w-56`}
        />

        {hasFilter && (
          <button
            onClick={clearFilters}
            className="text-sm text-gray-500 hover:text-red-500 underline"
          >
            ล้างตัวกรอง
          </button>
        )}
      </div>

      <p className="text-xs text-gray-400 mb-3">
        แสดง {startItem}-{endItem} จาก {filteredProducts.length} รายการ
      </p>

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
          {
            key: "slug",
            label: "Model",
            render: (row) => row.slug || "-",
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
        rows={pagedProducts}
      />

      <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />

      <ProductDetailModal product={detail} onClose={() => setDetail(null)} />
    </div>
  );
};

export default ProductAdmin;
