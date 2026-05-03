import React from 'react';
import { useEffect, useState } from 'react';
import { ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';

const blankForm = {
  title: '',
  crop_type: 'Tomato',
  price_per_kg: 25,
  quantity_kg: 100,
  description: '',
  region: '',
  harvest_date: '',
  is_available: true,
};

export default function FarmerDashboard() {
  const [tab, setTab] = useState('listings');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [image, setImage] = useState(null);
  const [progress, setProgress] = useState(0);
  const { pushToast } = useToast();

  const load = async () => {
    try {
      const [productData, orderData] = await Promise.all([marketplaceApi.myProducts(), marketplaceApi.orders()]);
      setProducts(productData);
      setOrders(orderData);
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveListing = async () => {
    try {
      const payload = {
        ...form,
        price_per_kg: Number(form.price_per_kg),
        quantity_kg: Number(form.quantity_kg),
        harvest_date: form.harvest_date || null,
      };
      const saved = editingProduct ? await marketplaceApi.updateProduct(editingProduct.id, payload) : await marketplaceApi.createProduct(payload);
      if (image) {
        const data = new FormData();
        data.append('file', image);
        await marketplaceApi.uploadProductImage(saved.id, data, setProgress);
      }
      pushToast(editingProduct ? 'Listing updated' : 'Listing added', 'success');
      setModalOpen(false);
      setEditingProduct(null);
      setForm(blankForm);
      setImage(null);
      setProgress(0);
      load();
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  const openEdit = (product) => {
    setEditingProduct(product);
    setForm({
      title: product.title,
      crop_type: product.crop_type,
      price_per_kg: product.price_per_kg,
      quantity_kg: product.quantity_kg,
      description: product.description || '',
      region: product.region,
      harvest_date: product.harvest_date || '',
      is_available: product.is_available,
    });
    setImage(null);
    setProgress(0);
    setModalOpen(true);
  };

  const toggleAvailability = async (product) => {
    try {
      setProducts((current) => current.map((item) => (item.id === product.id ? { ...item, is_available: !item.is_available } : item)));
      await marketplaceApi.updateProduct(product.id, { is_available: !product.is_available });
    } catch (error) {
      pushToast(error.message, 'error');
      load();
    }
  };

  const removeProduct = async (product) => {
    try {
      await marketplaceApi.deleteProduct(product.id);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      pushToast('Listing deleted', 'success');
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  const updateStatus = async (orderId, status) => {
    try {
      await marketplaceApi.updateOrderStatus(orderId, status);
      pushToast('Order status updated', 'success');
      load();
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <LoadingSkeleton rows={6} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-3xl font-extrabold">Farmer Dashboard</h1>
        <button className="btn-primary" onClick={() => { setEditingProduct(null); setForm(blankForm); setModalOpen(true); }}>
          <Plus className="h-4 w-4" />
          Add listing
        </button>
      </div>
      <div className="mt-6 flex gap-2">
        {['listings', 'orders'].map((item) => (
          <button key={item} className={tab === item ? 'btn-primary' : 'btn-secondary'} onClick={() => setTab(item)}>
            {item === 'listings' ? 'My listings' : 'Incoming orders'}
          </button>
        ))}
      </div>

      {tab === 'listings' ? (
        <section className="panel mt-5 overflow-x-auto rounded-md">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase text-slate-500 dark:bg-white/10">
              <tr>
                <th className="p-3">Product</th>
                <th className="p-3">Crop</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Available</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-t border-black/10 dark:border-white/10">
                  <td className="p-3 font-bold">{product.title}</td>
                  <td className="p-3">{product.crop_type}</td>
                  <td className="p-3">Rs {product.price_per_kg}/kg</td>
                  <td className="p-3">{product.quantity_kg} kg</td>
                  <td className="p-3">
                    <input type="checkbox" checked={product.is_available} onChange={() => toggleAvailability(product)} />
                  </td>
                  <td className="p-3">
                    <button className="btn-secondary mr-2 h-9 px-3" onClick={() => openEdit(product)}>
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button className="btn-secondary h-9 px-3" onClick={() => removeProduct(product)}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <section className="mt-5 grid gap-4">
          {orders.map((order) => (
            <article key={order.id} className="panel rounded-md p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-extrabold">Order #{order.id}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{order.customer?.name} - Rs {order.total_amount}</p>
                  <p className="mt-1 text-sm">{order.items.map((item) => `${item.product.title} (${item.quantity_kg} kg)`).join(', ')}</p>
                </div>
                <select className="field sm:w-44" value={order.status} onChange={(event) => updateStatus(order.id, event.target.value)} disabled={order.status === 'cancelled'}>
                  <option value="placed" disabled>
                    placed
                  </option>
                  <option value="confirmed">confirmed</option>
                  <option value="dispatched">dispatched</option>
                  <option value="delivered">delivered</option>
                  <option value="cancelled" disabled>
                    cancelled
                  </option>
                </select>
              </div>
            </article>
          ))}
          {!orders.length ? <div className="panel rounded-md p-8 text-center font-bold">No incoming orders yet.</div> : null}
        </section>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4">
          <div className="panel w-full max-w-2xl rounded-md p-5">
            <h2 className="text-xl font-extrabold">{editingProduct ? 'Edit listing' : 'Add listing'}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {['title', 'crop_type', 'region', 'harvest_date', 'price_per_kg', 'quantity_kg'].map((field) => (
                <label key={field} className="block">
                  <span className="label capitalize">{field.replaceAll('_', ' ')}</span>
                  <input className="field mt-1" type={field.includes('date') ? 'date' : field.includes('price') || field.includes('quantity') ? 'number' : 'text'} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} />
                </label>
              ))}
              <label className="sm:col-span-2">
                <span className="label">Description</span>
                <textarea className="field mt-1 h-24 py-3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </label>
              <label className="panel flex cursor-pointer items-center gap-3 rounded-md p-4 sm:col-span-2">
                <ImagePlus className="h-6 w-6 text-leaf" />
                <span className="font-bold">{image ? image.name : 'Drop or choose product image'}</span>
                <input className="hidden" type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} />
              </label>
              {progress ? <div className="h-2 rounded-md bg-slate-100 sm:col-span-2"><div className="h-full rounded-md bg-leaf" style={{ width: `${progress}%` }} /></div> : null}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => { setModalOpen(false); setEditingProduct(null); }}>
                Cancel
              </button>
              <button className="btn-primary" onClick={saveListing}>
                {editingProduct ? 'Update listing' : 'Save listing'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
