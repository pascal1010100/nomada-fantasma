'use client';

import { motion } from 'framer-motion';
import { SearchInput } from '@/components/ui/SearchInput';
import type { KeyboardEvent } from 'react';
import { useLocale } from 'next-intl';

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  className?: string;
  value?: string;
}

export default function SearchBar({ 
  onSearch, 
  placeholder = 'Buscar rutas...',
  className = '',
  value: searchQuery = '',
}: SearchBarProps) {
  const locale = useLocale();
  const handleClear = () => onSearch('');
  return () => clearTimeout(timer);
  }, [searchQuery, onSearch, delay]);

  const handleClear = useCallback(() => {
    setSearchQuery('');
    onSearch('');
  }, [onSearch]);
  return (
    <motion.div 
      className={`w-full max-w-2xl mx-auto ${className}`}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
    >
      <SearchInput
        value={searchQuery}
        onChange={onSearch}
        aria-label={placeholder}
        placeholder={placeholder}
        onClear={handleClear}
        showClear={!!searchQuery}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Escape') {
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="w-full shadow-lg shadow-cyberPurple/10 hover:shadow-cyberPurple/20 transition-shadow"
        iconClassName="group-hover:text-electricBlue transition-colors"
      />
      
      {searchQuery && (
        <motion.div 
          className="mt-1 text-xs text-foreground/70"
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {locale === "es" ? "Buscando:" : "Searching:"} <span className="font-medium text-cyberPurple">{searchQuery}</span>
        </motion.div>
      )}
    </motion.div>
  );
}
