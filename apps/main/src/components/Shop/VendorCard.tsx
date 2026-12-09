"use client";

import React, { useState } from 'react';
import { MapPin, Store, Heart, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatAbbreviatedNumber } from '@tamuu/shared';
import { StarRating } from './StarRating';

export interface VendorItem {
    id: string;
    nama_toko: string;
    slug: string;
    logo_url?: string | null;
    banner_url?: string | null;
    is_sponsored?: number;
    kota?: string | null;
    is_landing_featured?: number;
    kontak_utama?: string | null;
    nama_kategori?: string | null;
    category_id?: string | null;
    wishlist_count?: number;
    avg_rating?: number;
    review_count?: number;
}

interface VendorCardProps {
    vendor: VendorItem;
}

export const VendorCard = ({ vendor }: VendorCardProps) => {
    const router = useRouter();
    const [bannerError, setBannerError] = useState(false);
    const [logoError, setLogoError] = useState(false);

    const handleVendorClick = () => {
        if (!vendor.slug) return;
        router.push(`/shop/${vendor.slug}`);
    };

    const hasValidBanner = Boolean(vendor.banner_url) && !vendor.banner_url?.includes('unsplash.com') && !bannerError;
    const hasValidLogo = Boolean(vendor.logo_url) && !vendor.logo_url?.includes('unsplash.com') && !logoError;

    return (
        <div
            onClick={handleVendorClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleVendorClick();
                }
            }}
            className="group bg-white border border-[#F1F5F9] rounded-[1rem] md:rounded-[1.5rem] overflow-hidden flex flex-col hover:border-[#FFBF00]/40 hover:shadow-lg hover:shadow-[#0A1128]/5 transition-all duration-500 cursor-pointer flex-shrink-0 relative w-full md:w-[195px] h-[320px] md:h-[380px]"
        >
            {/* Banner Header */}
            <div className="relative h-[125px] md:h-[145px] overflow-hidden flex-shrink-0 bg-[#0A1128]">
                {hasValidBanner ? (
                    <img
                        src={vendor.banner_url!}
                        alt={vendor.nama_toko}
                        onError={() => setBannerError(true)}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0A1128] via-[#131F42] to-[#1E293B] flex items-center justify-center">
                        <img
                            src="/images/logo-tamuu-vfinal-v1.webp"
                            alt="Tamuu"
                            className="w-16 h-16 object-contain opacity-15"
                        />
                    </div>
                )}

                {Boolean(vendor.is_sponsored) && (
                    <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#FFBF00] text-[#0A1128] text-[8px] font-black uppercase tracking-widest flex items-center gap-1 shadow-sm">
                        <Sparkles className="w-2.5 h-2.5" />
                        Sponsored
                    </div>
                )}
            </div>

            {/* Overlapping Store Logo */}
            <div className="px-3 md:px-4 -mt-7 relative z-10 flex items-end justify-between">
                <div className="w-14 h-14 rounded-2xl border-4 border-white bg-white shadow-md overflow-hidden flex items-center justify-center flex-shrink-0">
                    {hasValidLogo ? (
                        <img
                            src={vendor.logo_url!}
                            alt={`${vendor.nama_toko} logo`}
                            onError={() => setLogoError(true)}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full bg-slate-50 flex items-center justify-center text-[#0A1128]">
                            <Store className="w-6 h-6 text-slate-400" />
                        </div>
                    )}
                </div>

                {Boolean(vendor.wishlist_count && vendor.wishlist_count > 0) && (
                    <div className="flex items-center gap-0.5 text-rose-500 pb-1">
                        <Heart className="w-2.5 h-2.5 fill-current" />
                        <span className="text-[8px] md:text-[9px] font-black">
                            {formatAbbreviatedNumber(vendor.wishlist_count!)}
                        </span>
                    </div>
                )}
            </div>

            {/* Store Details */}
            <div className="p-3 md:p-4 pt-2.5 flex flex-col flex-1 min-w-0 overflow-hidden bg-white">
                <h4 className="text-[11px] md:text-xs font-black text-[#0A1128] uppercase group-hover:text-[#FFBF00] transition-colors leading-tight line-clamp-2 mb-1.5">
                    {vendor.nama_toko}
                </h4>

                <StarRating
                    rating={vendor.avg_rating || 0}
                    count={vendor.review_count || 0}
                    size={10}
                    className="mb-2"
                />

                <div className="mt-auto space-y-2 pt-2 border-t border-slate-50">
                    <div className="flex flex-col gap-1">
                        <span className="text-[7px] md:text-[8px] flex items-center gap-1 font-black text-slate-400 uppercase tracking-widest truncate">
                            <MapPin className="w-2.5 h-2.5 text-[#FFBF00] flex-shrink-0" />
                            {vendor.kota?.replace(/^(kota|kab\.)\s+/gi, '') || 'Nasional'}
                        </span>
                        <span className="text-[7px] md:text-[8px] flex items-center gap-1 font-black text-slate-400 uppercase tracking-widest truncate">
                            <Store className="w-2.5 h-2.5 flex-shrink-0" />
                            {vendor.nama_kategori || 'Vendor'}
                        </span>
                    </div>

                    <p className="text-[9px] font-black uppercase tracking-widest text-[#FFBF00] group-hover:translate-x-0.5 transition-transform">
                        Kunjungi Toko &rarr;
                    </p>
                </div>
            </div>
        </div>
    );
};
