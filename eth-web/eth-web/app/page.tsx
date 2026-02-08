// app/page.tsx
import Swap from './components/Swap';
import Header from './components/Header';

export default function Home() {
  return (
    <div className="relative min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex flex-col">
      {/* Header */}
      <Header />

      {/* Background image on the left */}
      <img
        src="/Mother_Kartli_full.png" // замените на ваш путь
        alt="Background left"
        className="absolute left-50 top-30 h-auto w-70 object-contain pointer-events-none"
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col justify-center items-center px-4 z-10 relative">
        <div className="text-center mb-8 max-w-xl">
          <h2 className="text-4xl font-bold mb-4">
            Swap any token to our token
          </h2>
          <p className="text-gray-600">
            Simple swap with automatic backing via Glue Protocol
          </p>
        </div>

        {/* Swap component centered */}
        <div className="w-full max-w-md">
          <Swap />
        </div>
      </main>
    </div>
  );
}
