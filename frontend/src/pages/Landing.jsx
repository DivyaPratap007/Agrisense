import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BrainCircuit, ShieldCheck, Sprout } from 'lucide-react';

const features = [
  { icon: BrainCircuit, title: 'Model Ensemble', text: 'LR, Random Forest, and XGBoost demand classifiers with calibrated confidence.' },
  { icon: BarChart3, title: 'Market Signals', text: 'Crop, region, season, price, rainfall, temperature, and festival effects in one view.' },
  { icon: ShieldCheck, title: 'Decision History', text: 'Authenticated prediction history for repeat analysis and stakeholder review.' },
];

export default function Landing() {
  return (
    <main>
      <section className="relative overflow-hidden bg-forest text-white">
        <div className="absolute inset-0 opacity-20">
          <img
            src="https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1800&q=80"
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
        <div className="relative mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl content-center gap-10 px-4 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-sm font-bold">
              <Sprout className="h-4 w-4 text-amber-300" />
              Agricultural demand intelligence
            </div>
            <h1 className="max-w-3xl text-5xl font-extrabold leading-tight md:text-7xl">Farm2Market</h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-white/85">
              Predict crop demand as Low, Medium, or High using machine learning signals built for farmers,
              market stakeholders, and policy teams.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="btn-primary bg-amber text-white hover:bg-amber/90">
                Start Predicting
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/dashboard" className="btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/15">
                View Analytics
              </Link>
            </div>
          </div>
          <div className="panel rounded-md bg-white/95 p-5 text-slate-900 dark:bg-[#111b15]/90 dark:text-white">
            <div className="grid grid-cols-3 gap-3">
              {['LR', 'RF', 'XGBoost'].map((model, index) => (
                <div key={model} className="rounded-md bg-forest/5 p-4 dark:bg-white/10">
                  <p className="font-mono text-xs font-bold text-slate-500 dark:text-slate-300">{model}</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-forest dark:text-white">
                    {['87.6%', '90.0%', '93.6%'][index]}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 h-44 rounded-md bg-gradient-to-br from-forest via-leaf to-amber p-5 text-white">
              <p className="font-mono text-sm font-bold">Latest Signal</p>
              <p className="mt-8 text-4xl font-extrabold">High</p>
              <p className="mt-2 text-sm text-white/80">Tomato demand projection, West region</p>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-4 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <article key={title} className="panel rounded-md p-5">
              <Icon className="h-6 w-6 text-amber" />
              <h2 className="mt-4 text-xl font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
