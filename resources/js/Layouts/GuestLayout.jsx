import PWAInstallPrompt from '@/Components/PWAInstallPrompt';

export default function Guest({ children }) {
    return (
        <div className="min-h-screen flex flex-col sm:justify-center items-center p-4 sm:p-0 bg-slate-100 relative overflow-hidden">
                        <div className="w-full sm:max-w-[420px] p-8 sm:p-10 bg-white shadow-xl rounded-3xl border border-slate-200 relative z-10 transition-all duration-500 hover:shadow-[0_20px_60px_-10px_rgba(0,0,0,0.08)]">
                {children}
            </div>
            <PWAInstallPrompt />
        </div>
    );
}
