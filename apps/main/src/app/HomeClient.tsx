"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import {
    Store,
    ShoppingBag,
    LayoutGrid,
    ChevronLeft,
    ChevronRight,
    MapPin,
    Star,
    ArrowRight
} from 'lucide-react';
import { Container } from '@/components/ui/Container';
import { MultiCarousel } from '@/components/ui/MultiCarousel';
import { ProductCard } from '@/components/Shop/ProductCard';
import { ProductGrid } from '@/components/Shop/ProductGrid';
import { VendorGrid } from '@/components/Shop/VendorGrid';
import { SpecialAdsScroller } from '@/components/Shop/SpecialAdsScroller';
import { SEOListingFooter } from '@/components/Shop/SEOListingFooter';
import { PremiumLoader } from '@/components/ui/PremiumLoader';
import { ShopIcon } from '@tamuu/ui';
import Link from 'next/link';
import { API_BASE } from '@/lib/api';

export default function HomeContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    
    const initialTab = searchParams.get('tab');
    const [activeTab, setActiveTab] = useState<'products' | 'stores'>(
        initialTab === 'stores' || initialTab === 'vendor' ? 'stores' : 'products'
    );
    const [data, setData] = useState<any>({ 
        slides: [], 
        products: [], 
        vendors: [],
        featured: [], 
        blog: [],
        categories: [],
        specialAds: [],
        specialBanner: null,
        specialProducts: []
    });
    const [isLoading, setIsLoading] = useState(true);

    const currentCategory = (searchParams.get('category') || 'all').toLowerCase();
    const currentCity = (searchParams.get('city') || 'all').toLowerCase();

    useEffect(() => {
        const fetchAll = async () => {
            setIsLoading(true);
            try {
                // Fetch comprehensive home data
                const [slidesRes, productsRes, vendorsRes, featuredRes, blogRes, catRes, adsBannerRes, specialProductsRes] = await Promise.all([
                    fetch(`${API_BASE}/api/shop/carousel`).then(r => r.json()),
                    fetch(`${API_BASE}/api/shop/products/discovery?limit=50`).then(r => r.json()),
                    fetch(`${API_BASE}/api/shop/directory`).then(r => r.ok ? r.json() : { vendors: [] }).catch(() => ({ vendors: [] })),
                    fetch(`${API_BASE}/api/shop/products/featured`).then(r => r.json()),
                    fetch(`${API_BASE}/api/blog?limit=6`).then(r => r.json()),
                    fetch(`${API_BASE}/api/shop/categories`).then(r => r.json()),
                    fetch(`${API_BASE}/api/shop/ads?position=SHOP_SPECIAL_FOR_YOU`).then(r => r.json()),
                    fetch(`${API_BASE}/api/shop/products/special`).then(r => r.json())
                ]);

                setData({
                    slides: slidesRes?.slides || [],
                    products: productsRes?.products || [],
                    vendors: vendorsRes?.vendors || [],
                    featured: featuredRes?.products || [],
                    blog: blogRes || [],
                    categories: catRes?.categories || [],
                    specialAds: [],
                    specialBanner: adsBannerRes?.ads?.[0] || null,
                    specialProducts: specialProductsRes?.products || specialProductsRes || []
                });
            } catch (err) {
                console.error('Failed to fetch home data:', err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchAll();
    }, []);

    const categoryConfig = useMemo(() => {
        const ALL_CAT = { name: 'All', icon: 'LayoutGrid', slug: 'all' };
        const dynamicCats = data.categories.map((c: any) => ({
            name: c.name,
            icon: c.icon,
            slug: c.slug
        }));
        return [ALL_CAT, ...dynamicCats];
    }, [data.categories]);

    const filteredProducts = useMemo(() => {
        return data.products.filter((p: any) => {
            const matchesCategory = currentCategory === 'all' || p.kategori_produk?.toLowerCase().includes(currentCategory);
            return matchesCategory;
        });
    }, [data.products, currentCategory]);

    const filteredVendors = useMemo(() => {
        if (currentCategory === 'all') return data.vendors;
        const selectedCat = data.categories.find((c: any) => c.slug?.toLowerCase() === currentCategory);
        const normalizedTarget = (selectedCat?.name || currentCategory).toLowerCase();
        return data.vendors.filter((v: any) => {
            const vendorCat = (v.nama_kategori || '').toLowerCase();
            const vendorCatSlug = vendorCat.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            return (
                (selectedCat?.id && v.category_id === selectedCat.id) ||
                vendorCat === normalizedTarget ||
                vendorCat.includes(currentCategory) ||
                vendorCatSlug === currentCategory
            );
        });
    }, [data.vendors, data.categories, currentCategory]);

    const handleCategoryClick = useCallback((slug: string) => {
        const params = new URLSearchParams(searchParams.toString());
        if (slug === 'all') params.delete('category');
        else params.set('category', slug);
        router.push(`/?${params.toString()}`);
    }, [router, searchParams]);

    const handleScroll = (id: string, distance: number) => {
        const el = document.getElementById(id);
        if (el) el.scrollBy({ left: distance, behavior: 'smooth' });
    };

    if (isLoading) return <PremiumLoader variant="full" label="Sinkronisasi Ekosistem Tamuu..." showLabel />;

    return (
        <main className="min-h-screen bg-white">
            {/* [ENTERPRISE SEO FIX] Breadcrumb dihapus dari Homepage.
                Breadcrumb tidak boleh ada di root page ('/') karena merupakan level 0 dari hierarki.
                Ini adalah anti-pattern SEO dan membuang screen real-estate. */}
            <Container className="pt-24 pb-32">

                {/* Hero Carousel */}
                <section className="mb-12">
                    {data.slides.length > 0 && <MultiCarousel items={data.slides} />}
                </section>

                {/* Search & Tabs */}
                <section className="max-w-5xl mx-auto mb-16 px-4">
                    <div className="flex flex-col gap-8">
                        <div className="flex items-center justify-center gap-2 p-1.5 bg-slate-50 rounded-2xl border border-slate-100 w-fit mx-auto">
                            <button 
                                onClick={() => setActiveTab('products')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'products' ? 'bg-[#0A1128] text-white shadow-lg' : 'text-slate-400 hover:text-[#0A1128]'}`}
                            >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                Produk
                            </button>
                            <button 
                                onClick={() => setActiveTab('stores')}
                                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'stores' ? 'bg-[#0A1128] text-white shadow-lg' : 'text-slate-400 hover:text-[#0A1128]'}`}
                            >
                                <Store className="w-3.5 h-3.5" />
                                Vendor
                            </button>
                        </div>

                        {/* Category Scroller */}
                        <div className="relative group">
                            <div className="absolute left-0 top-1/2 -translate-y-1/2 z-10 -ml-4 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                                <button 
                                    onClick={() => handleScroll('category-scroll', -200)}
                                    className="p-2 rounded-full bg-white shadow-lg border border-slate-100 hover:bg-[#FFBF00] transition-all"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                            </div>
                            
                            <div 
                                id="category-scroll"
                                className="flex overflow-x-auto gap-3 pb-4 no-scrollbar scroll-smooth px-4 -mx-4 snap-x"
                            >
                                {categoryConfig.map((cat) => {
                                    const isActive = currentCategory === cat.slug;
                                    return (
                                        <button
                                            key={cat.slug}
                                            onClick={() => handleCategoryClick(cat.slug)}
                                            className={`flex items-center gap-2 px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all whitespace-nowrap snap-start ${
                                                isActive 
                                                ? 'bg-white border-[#FFBF00] text-[#0A1128] shadow-lg shadow-[#FFBF00]/10' 
                                                : 'bg-white border-[#F1F5F9] text-slate-400 hover:border-slate-200'
                                            }`}
                                        >
                                            <ShopIcon 
                                                name={cat.icon} 
                                                size={16} 
                                                className={isActive ? 'text-[#FFBF00]' : 'text-slate-300'} 
                                            />
                                            {cat.name}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="absolute right-0 top-1/2 -translate-y-1/2 z-10 -mr-4 opacity-0 group-hover:opacity-100 transition-opacity hidden md:block">
                                <button 
                                    onClick={() => handleScroll('category-scroll', 200)}
                                    className="p-2 rounded-full bg-white shadow-lg border border-slate-100 hover:bg-[#FFBF00] transition-all"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Ads Section */}
                <section className="mb-20">
                    <SpecialAdsScroller 
                        biddingAds={data.specialAds}
                        specialBanner={data.specialBanner}
                        specialProducts={data.specialProducts}
                    />
                </section>

                {/* Featured Products (Restored 1:1) */}
                <section className="mb-20">
                    <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-6 px-2 mb-8">
                        <h2 className="text-xl md:text-2xl font-black uppercase italic tracking-tighter text-[#0A1128]">Produk Featured</h2>
                        <div className="flex gap-2">
                            <button onClick={() => handleScroll('featured-products-scroll', -300)} className="p-2 rounded-full bg-slate-50 border border-[#F1F5F9] hover:bg-[#FFBF00] transition-all shadow-sm"><ChevronLeft className="w-4 h-4 md:w-5 md:h-5" /></button>
                            <button onClick={() => handleScroll('featured-products-scroll', 300)} className="p-2 rounded-full bg-slate-50 border border-[#F1F5F9] hover:bg-[#FFBF00] transition-all shadow-sm"><ChevronRight className="w-4 h-4 md:w-5 md:h-5" /></button>
                        </div>
                    </div>
                    <div 
                        id="featured-products-scroll" 
                        className="flex gap-4 md:gap-6 overflow-x-auto no-scrollbar pb-6 snap-x snap-mandatory scroll-smooth px-2"
                    >
                        {data.featured.map((p: any) => (
                            <div key={p.id} className="snap-start flex-shrink-0">
                                <ProductCard key={p.id} product={p} />
                            </div>
                        ))}
                    </div>
                </section>

                {/* All Products / Vendors Grid with Load More */}
                <section className="mb-32">
                    {activeTab === 'products' ? (
                        <ProductGrid 
                            products={filteredProducts}
                            fallbackProducts={data.products}
                            title="Semua Produk"
                        />
                    ) : (
                        <VendorGrid 
                            vendors={filteredVendors}
                            fallbackVendors={data.vendors}
                            title="Semua Vendor"
                        />
                    )}
                </section>

                {/* RESTORED BLOG SECTION (FIXED DATA MAPPING) */}
                {data.blog.length > 0 && (
                    <section className="mt-20 pt-20 border-t border-[#F1F5F9]">
                        <div className="flex items-center justify-between mb-8 px-4">
                            <div className="flex items-center gap-3">
                                <div className="w-1.5 h-6 bg-[#FFBF00] rounded-full" />
                                <Link href="/blog">
                                    <h2 className="text-lg md:text-2xl font-black text-[#0A1128] hover:text-[#FFBF00] transition-colors cursor-pointer uppercase tracking-tight italic">Tamuu Blog</h2>
                                </Link>
                            </div>
                            <div className="flex items-center gap-2">
                                <button onClick={() => handleScroll('blog-scroll', -300)} className="p-2 rounded-full bg-slate-50 border border-slate-100 hover:bg-[#FFBF00] transition-all"><ChevronLeft className="w-4 h-4" /></button>
                                <button onClick={() => handleScroll('blog-scroll', 300)} className="p-2 rounded-full bg-slate-50 border border-slate-100 hover:bg-[#FFBF00] transition-all"><ChevronRight className="w-4 h-4" /></button>
                            </div>
                        </div>
                        <div 
                            id="blog-scroll"
                            className="flex gap-6 overflow-x-auto no-scrollbar pb-6 px-4 snap-x scroll-smooth"
                        >
                            {data.blog.map((post: any) => {
                                const isLogo = !post.featured_image || post.featured_image.includes('logo-tamuu');
                                return (
                                    <Link key={post.id} href={`/blog/${post.slug}`} prefetch={false} className="group cursor-pointer w-[280px] md:w-[320px] flex-shrink-0 snap-start">
                                        <div className="aspect-[4/3] rounded-[1.5rem] md:rounded-[2rem] overflow-hidden mb-4 bg-slate-50 border border-[#F1F5F9] relative shadow-sm">
                                            <img 
                                                src={post.featured_image || '/images/logo-tamuu-vfinal-v1.webp'} 
                                                className={`w-full h-full transition-transform duration-700 ${isLogo ? 'object-contain p-12 opacity-20' : 'object-cover group-hover:scale-105'}`} 
                                                alt={post.title} 
                                            />
                                            <div className="absolute top-4 left-4 px-3 py-1 bg-white/90 backdrop-blur-sm rounded-lg text-[8px] font-black text-[#0A1128] uppercase tracking-widest">
                                                {post.category || 'Inspirasi'}
                                            </div>
                                        </div>
                                        <div className="px-2">
                                            <h3 className="text-sm md:text-base font-black leading-tight uppercase tracking-tight text-[#0A1128] group-hover:text-[#FFBF00] transition-colors line-clamp-2">{post.title}</h3>
                                            <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-widest">Read Article</p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                <SEOListingFooter />
            </Container>
        </main>
    );
}
