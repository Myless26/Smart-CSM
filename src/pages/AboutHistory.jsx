import React from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Droplets, Clock, MapPin, Award, Users, ChevronRight, Activity, ShieldCheck, Globe, Waves } from 'lucide-react';

export default function AboutHistory() {
    return (
        <div className="min-h-screen relative flex flex-col overflow-x-hidden water-bg">
            <Navbar />

            {/* Hero Section */}
            <section className="relative pt-32 pb-20 px-6 lg:px-8 text-center bg-gradient-to-b from-blue-600/10 to-transparent">
                <div className="max-w-4xl mx-auto">
                    <span className="inline-block px-4 py-1.5 rounded-full bg-blue-600/10 border border-blue-400/20 text-blue-600 text-[10px] font-black uppercase tracking-[0.3em] mb-8">Heritage & Evolution</span>
                    <h1 className="text-5xl md:text-7xl font-black text-slate-900 tracking-tight leading-tight mb-8">
                        A Legacy of <span className="text-blue-600">Pure Progress</span>
                    </h1>
                    <p className="text-xl text-slate-600 font-medium leading-relaxed max-w-3xl mx-auto">
                        PrimeWater is more than just a utility provider; we are partners in progress. Since 1982, we've pioneered sustainable water management, bringing world-class technology to millions of households.
                    </p>
                </div>
            </section>

            {/* Stats Section */}
            <section className="py-20 px-6 lg:px-8 relative z-10">
                <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
                    {[
                        { label: "Years of Service", value: "40+", icon: <Clock className="text-blue-600" /> },
                        { label: "Happy Households", value: "2.5M+", icon: <Users className="text-emerald-600" /> },
                        { label: "Barangays Served", value: "500+", icon: <MapPin className="text-indigo-600" /> },
                        { label: "Safety Awards", value: "15+", icon: <Award className="text-orange-500" /> }
                    ].map((stat, i) => (
                        <div key={i} className="p-8 rounded-[32px] bg-white border border-slate-100 shadow-xl shadow-slate-200/50 hover:-translate-y-1 transition-all">
                            <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center mb-6">
                                {stat.icon}
                            </div>
                            <h3 className="text-4xl font-black text-slate-900 tracking-tighter mb-2">{stat.value}</h3>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Timeline Section */}
            <section className="py-24 px-6 lg:px-8 bg-white/40 backdrop-blur-md relative z-10 border-y border-white/20">
                <div className="max-w-5xl mx-auto">
                    <div className="text-center mb-20">
                        <h2 className="text-4xl font-black text-slate-900 tracking-tight">Milestones of <span className="text-blue-600">Innovation</span></h2>
                        <p className="text-slate-500 font-bold uppercase tracking-[0.2em] text-[10px] mt-4">Journey through our records</p>
                    </div>

                    <div className="space-y-12 relative">
                        {/* Logic for vertical line */}
                        <div className="absolute left-[39px] md:left-1/2 top-4 bottom-4 w-px bg-blue-200 -translate-x-1/2"></div>

                        {[
                            { year: "1982", title: "Foundation", desc: "PrimeWater was established as a premier water solution provider for growing residential sectors." },
                            { year: "2005", title: "National Expansion", desc: "Partnered with key Water Districts to modernize aging infrastructure across multiple provinces." },
                            { year: "2018", title: "Smart Integration", desc: "Introduced digital metering and automated pressure management systems to reduce NRW." },
                            { year: "2024", title: "CSM Era", desc: "Launched the Smart Customer Service Management platform, bringing AI-driven support to the community." }
                        ].map((ev, i) => (
                            <div key={i} className={`flex flex-col md:flex-row items-center gap-8 ${i % 2 === 1 ? 'md:flex-row-reverse' : ''}`}>
                                <div className="flex-1 text-left md:text-right hidden md:block">
                                    {i % 2 === 0 ? (
                                        <div>
                                            <h4 className="text-2xl font-black text-slate-800">{ev.title}</h4>
                                            <p className="text-slate-500 text-sm font-medium mt-2 leading-relaxed">{ev.desc}</p>
                                        </div>
                                    ) : null}
                                </div>
                                <div className="w-20 h-20 rounded-full bg-blue-600 text-white flex items-center justify-center font-black text-xl shadow-xl shadow-blue-500/30 shrink-0 relative z-20 border-[6px] border-white">
                                    {ev.year}
                                </div>
                                <div className="flex-1 text-left">
                                    {i % 2 === 1 || window.innerWidth < 768 ? (
                                        <div>
                                            <h4 className="text-2xl font-black text-slate-800">{ev.title}</h4>
                                            <p className="text-slate-500 text-sm font-medium mt-2 leading-relaxed">{ev.desc}</p>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Malaybalay Partnership Section */}
            <section className="py-24 px-6 lg:px-8 relative z-10 overflow-hidden">
                <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center gap-20">
                    <div className="lg:w-1/2">
                        <div className="relative">
                            <div className="absolute -top-10 -left-10 w-40 h-40 bg-blue-400/20 rounded-full blur-3xl"></div>
                            <div className="relative p-12 rounded-[48px] bg-slate-900 shadow-2xl overflow-hidden group">
                                <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-transparent"></div>
                                <div className="relative z-10 text-white">
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center">
                                            <Droplets size={32} />
                                        </div>
                                        <div>
                                            <h4 className="text-2xl font-black tracking-tight">United Vision</h4>
                                            <p className="text-[10px] font-bold text-blue-300 uppercase tracking-widest mt-1">Malaybalay Water District</p>
                                        </div>
                                    </div>
                                    <p className="text-slate-400 font-medium leading-[1.8] text-lg lg:text-xl">
                                        Our partnership with the Malaybalay City Water District represents a landmark synergy. We combine local heritage with world-class engineering to ensure every tap in the city flows with pure, sustainable water.
                                    </p>
                                    <div className="mt-10 flex gap-4">
                                        <Link to="/customer-service" className="px-6 py-3 rounded-xl bg-white text-slate-900 font-black text-xs uppercase tracking-widest hover:scale-105 transition-all">Support Desk</Link>
                                    </div>
                                </div>
                                <Waves className="absolute -bottom-20 -right-20 w-80 h-80 text-white/5 -rotate-45" />
                            </div>
                        </div>
                    </div>
                    <div className="lg:w-1/2 space-y-12">
                        <h2 className="text-4xl lg:text-5xl font-black text-slate-900 leading-tight">Empowering the <br /><span className="text-blue-600">City of Malaybalay.</span></h2>
                        <div className="space-y-6">
                            {[
                                { title: "Public Infrastructure", desc: "Rehabilitated over 20+ km of main pipelines to minimize water loss.", icon: <Activity className="text-blue-500" /> },
                                { title: "Safety Assured", desc: "Rigorous ISO-standard testing conducted hourly across all pumping stations.", icon: <ShieldCheck className="text-emerald-500" /> },
                                { title: "24/7 Monitoring", desc: "Smart sensors across the city grid provide real-time pressure diagnostics.", icon: <Globe className="text-indigo-500" /> }
                            ].map((item, i) => (
                                <div key={i} className="flex gap-6 p-6 rounded-3xl bg-white border border-slate-100 hover:border-blue-200 transition-all shadow-sm hover:shadow-md">
                                    <div className="shrink-0 p-3 bg-slate-50 rounded-xl h-fit">{item.icon}</div>
                                    <div>
                                        <h5 className="font-black text-slate-800 text-lg mb-1">{item.title}</h5>
                                        <p className="text-slate-500 text-sm font-medium leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer / CTA Section */}
            <section className="py-24 px-6 lg:px-8 bg-blue-600 text-white text-center relative z-10 mx-6 lg:mx-12 rounded-[64px] mb-12 shadow-2xl shadow-blue-500/40 overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-700 to-blue-500 opacity-50"></div>
                <div className="relative z-10 max-w-3xl mx-auto">
                    <Droplets className="mx-auto h-16 w-16 mb-8 text-blue-200" />
                    <h2 className="text-4xl lg:text-6xl font-black tracking-tight mb-8 leading-tight">Ready to join our <br />smart community?</h2>
                    <div className="flex flex-col sm:flex-row justify-center gap-4">
                        <Link to="/signup" className="px-10 py-5 bg-white text-blue-600 rounded-3xl font-black uppercase tracking-widest text-sm shadow-xl hover:scale-105 active:scale-95 transition-all">Open Account Now</Link>
                        <Link to="/login" className="px-10 py-5 bg-blue-700 text-white border-2 border-blue-400 rounded-3xl font-black uppercase tracking-widest text-sm shadow-xl hover:scale-105 active:scale-95 transition-all">Resident Login</Link>
                    </div>
                </div>
            </section>

            {/* Basic Footer */}
            <footer className="pb-12 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">
                PrimeWater Smart CSM &copy; 2026 - A Heritage of Service
            </footer>
        </div>
    );
}
