import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

export default function Cart() {
  const { items, subtotal, updateQuantity, removeItem, clearCart } = useCart();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const delivery = items.length ? 80 : 0;

  const placeOrder = async () => {
    try {
      await marketplaceApi.createOrder(items.map((item) => ({ product_id: item.product.id, quantity_kg: item.quantity_kg })));
      clearCart();
      pushToast('Order placed successfully', 'success');
      navigate('/marketplace/orders');
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Cart</h1>
      {!items.length ? (
        <div className="panel mt-6 rounded-md p-8 text-center">
          <p className="font-bold">Your cart is empty.</p>
          <Link className="btn-primary mt-4" to="/marketplace">
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="space-y-3">
            {items.map((item) => (
              <article key={item.product.id} className="panel flex flex-col gap-4 rounded-md p-4 sm:flex-row sm:items-center">
                <img src={item.product.image_url || ''} alt="" className="h-20 w-20 rounded-md bg-slate-100 object-cover dark:bg-white/10" />
                <div className="flex-1">
                  <h2 className="font-extrabold">{item.product.title}</h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">Rs {item.product.price_per_kg}/kg</p>
                </div>
                <input
                  className="field w-28"
                  type="number"
                  min="1"
                  max={item.product.quantity_kg}
                  value={item.quantity_kg}
                  onChange={(event) => updateQuantity(item.product.id, event.target.value)}
                />
                <p className="w-28 font-extrabold">Rs {(item.quantity_kg * item.product.price_per_kg).toFixed(2)}</p>
                <button className="btn-secondary h-10 px-3" onClick={() => removeItem(item.product.id)} aria-label="Remove item">
                  <Trash2 className="h-4 w-4" />
                </button>
              </article>
            ))}
          </section>
          <aside className="panel fixed inset-x-0 bottom-0 z-30 rounded-t-md p-4 shadow-soft dark:bg-[#16231b] lg:static lg:rounded-md">
            <h2 className="text-xl font-extrabold">Order Summary</h2>
            <div className="mt-4 space-y-2 text-sm font-semibold">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>Rs {subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated delivery</span>
                <span>Rs {delivery.toFixed(2)}</span>
              </div>
              <div className="border-t border-black/10 pt-3 text-lg font-extrabold dark:border-white/10">
                <div className="flex justify-between">
                  <span>Total</span>
                  <span>Rs {(subtotal + delivery).toFixed(2)}</span>
                </div>
              </div>
            </div>
            <button className="btn-primary mt-5 w-full" onClick={placeOrder}>
              Place Order
            </button>
          </aside>
        </div>
      )}
    </main>
  );
}
