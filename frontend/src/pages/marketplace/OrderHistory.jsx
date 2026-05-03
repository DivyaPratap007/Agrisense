import React from 'react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Star } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useToast } from '../../context/ToastContext';

const steps = ['placed', 'confirmed', 'dispatched', 'delivered'];

export default function OrderHistory() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewOrder, setReviewOrder] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const { pushToast } = useToast();

  const load = async () => {
    try {
      const data = await marketplaceApi.orders();
      setOrders(data);
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitReview = async () => {
    const farmerId = reviewOrder.items[0]?.product?.farmer_id;
    try {
      await marketplaceApi.createReview({ order_id: reviewOrder.id, farmer_id: farmerId, rating, comment });
      pushToast('Review submitted', 'success');
      setReviewOrder(null);
      setComment('');
      load();
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <LoadingSkeleton rows={6} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-extrabold">Orders</h1>
      <div className="mt-6 space-y-4">
        {orders.length ? (
          orders.map((order) => {
            const activeIndex = steps.indexOf(order.status);
            return (
              <article key={order.id} className="panel rounded-md p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <h2 className="text-lg font-extrabold">Order #{order.id}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{new Date(order.created_at).toLocaleString()}</p>
                    <p className="mt-2 font-semibold">
                      {order.items.map((item) => `${item.product.title} (${item.quantity_kg} kg)`).join(', ')}
                    </p>
                  </div>
                  <span className="rounded-md bg-forest/10 px-3 py-1 text-sm font-extrabold text-forest dark:text-emerald-300">{order.status}</span>
                </div>
                <div className="mt-5 grid gap-2 sm:grid-cols-4">
                  {steps.map((step, index) => (
                    <div key={step} className={`rounded-md p-2 text-center text-xs font-extrabold ${index <= activeIndex ? 'bg-leaf text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10'}`}>
                      {step}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link className="btn-secondary h-10" to={`/marketplace/orders/${order.id}/chat`}>
                    <MessageSquare className="h-4 w-4" />
                    Chat
                  </Link>
                  {order.status === 'delivered' && !order.has_review ? (
                    <button className="btn-primary h-10" onClick={() => setReviewOrder(order)}>
                      Leave review
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })
        ) : (
          <div className="panel rounded-md p-8 text-center font-bold">No orders yet.</div>
        )}
      </div>

      {reviewOrder ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <div className="panel w-full max-w-md rounded-md p-5">
            <h2 className="text-xl font-extrabold">Leave review</h2>
            <div className="mt-4 flex gap-1 text-amber">
              {Array.from({ length: 5 }).map((_, index) => (
                <button key={index} onClick={() => setRating(index + 1)} aria-label={`Rate ${index + 1}`}>
                  <Star className={`h-7 w-7 ${index < rating ? 'fill-current' : ''}`} />
                </button>
              ))}
            </div>
            <textarea className="field mt-4 h-28 py-3" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Share your experience" />
            <div className="mt-4 flex justify-end gap-2">
              <button className="btn-secondary" onClick={() => setReviewOrder(null)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={submitReview}>
                Submit
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
