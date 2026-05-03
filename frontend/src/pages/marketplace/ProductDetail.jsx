import React from 'react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ImageOff, ShoppingCart, Star } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const { addItem } = useCart();
  const { pushToast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const data = await marketplaceApi.product(id);
        setProduct(data);
        const reviewData = await marketplaceApi.farmerReviews(data.farmer_id);
        setReviews(reviewData.reviews);
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, pushToast]);

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <LoadingSkeleton rows={6} />
      </main>
    );
  }

  if (!product) return null;

  const handleAdd = () => {
    addItem(product, Number(quantity));
    pushToast('Added to cart', 'success');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="overflow-hidden rounded-md bg-slate-100 dark:bg-white/10">
          {product.image_url ? (
            <img src={product.image_url} alt={product.title} className="max-h-[560px] w-full object-cover" />
          ) : (
            <div className="grid min-h-[360px] place-items-center text-slate-400">
              <ImageOff className="h-16 w-16" />
            </div>
          )}
        </section>
        <section>
          <span className="rounded-md bg-leaf/10 px-3 py-1 text-sm font-extrabold text-leaf dark:text-emerald-300">{product.crop_type}</span>
          <h1 className="mt-4 text-4xl font-extrabold">{product.title}</h1>
          <p className="mt-3 text-slate-600 dark:text-slate-300">{product.description || 'Fresh crop listing from the farmer.'}</p>
          <div className="mt-5 text-3xl font-extrabold">Rs {product.price_per_kg}/kg</div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="panel rounded-md p-4">
              <p className="text-sm font-semibold text-slate-500">Available stock</p>
              <p className="mt-1 text-xl font-extrabold">{product.quantity_kg} kg</p>
            </div>
            <div className="panel rounded-md p-4">
              <p className="text-sm font-semibold text-slate-500">Harvest date</p>
              <p className="mt-1 text-xl font-extrabold">{product.harvest_date || 'Recent'}</p>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <input
              className="field sm:w-32"
              type="number"
              min="1"
              max={product.quantity_kg}
              value={quantity}
              onChange={(event) => setQuantity(Math.min(product.quantity_kg, Math.max(1, Number(event.target.value))))}
            />
            <button className="btn-primary" onClick={handleAdd}>
              <ShoppingCart className="h-4 w-4" />
              Add to Cart
            </button>
          </div>
          <div className="panel mt-6 rounded-md p-4">
            <p className="text-sm font-semibold text-slate-500">Farmer</p>
            <h2 className="mt-1 text-xl font-extrabold">{product.farmer?.name}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {product.region} - {product.avg_rating || 'New'} average rating
            </p>
          </div>
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Farmer Reviews</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {reviews.length ? (
            reviews.map((review) => (
              <article key={review.id} className="panel rounded-md p-4">
                <div className="flex items-center gap-1 text-amber">
                  {Array.from({ length: review.rating }).map((_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-slate-700 dark:text-slate-200">{review.comment || 'No comment provided.'}</p>
                <p className="mt-3 text-sm font-bold text-slate-500">{review.reviewer?.name}</p>
              </article>
            ))
          ) : (
            <p className="text-slate-600 dark:text-slate-300">No reviews yet.</p>
          )}
        </div>
      </section>
    </main>
  );
}
