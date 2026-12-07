import { Armchair, BookOpen, Camera, Dumbbell, Home, Shirt } from 'lucide-react';

interface ProductFallbackArtProps {
  categoryName: string;
  title: string;
}

export function ProductFallbackArt({ categoryName, title }: ProductFallbackArtProps) {
  const Icon =
    categoryName === 'Electronics'
      ? Camera
      : categoryName === 'Books'
        ? BookOpen
        : categoryName === 'Furniture'
          ? Armchair
          : categoryName === 'Fashion'
            ? Shirt
            : categoryName === 'Sports'
              ? Dumbbell
              : Home;

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#f1f4f1] text-[#355346] px-6 text-center select-none">
      <Icon className="w-9 h-9 stroke-[1.5] text-[#176b4b]/80 mb-2.5" aria-hidden="true" />
      <span className="text-[11px] uppercase tracking-[0.12em] text-[#5c6f65] font-medium">
        {categoryName}
      </span>
      <span className="mt-1 text-xs text-[#31443b] font-medium line-clamp-1 max-w-[200px]">
        {title}
      </span>
    </div>
  );
}
