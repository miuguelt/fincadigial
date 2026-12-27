import React from 'react';
import { motion } from 'framer-motion';
import { MessageCircle, X } from 'lucide-react';
import { cn } from '@/shared/ui/cn';

interface ChatToggleButtonProps {
  isOpen: boolean;
  unreadCount: number;
  onToggle: () => void;
}

export const ChatToggleButton: React.FC<ChatToggleButtonProps> = ({
  isOpen,
  unreadCount,
  onToggle,
}) => (
  <motion.button
    type="button"
    whileTap={{ scale: 0.9 }}
    onClick={onToggle}
    className={cn(
      'fixed bottom-3 right-[3.75rem] sm:bottom-4 sm:right-[4.5rem] z-[9998]',
      'h-10 w-10 sm:h-11 sm:w-11 rounded-full',
      'flex items-center justify-center relative',
      'backdrop-blur-md transition-all duration-300 shadow-sm hover:shadow-md',
      isOpen
        ? 'bg-card/90 text-foreground border border-border/50 opacity-100 scale-105'
        : 'bg-card/70 dark:bg-card/60 text-foreground/70 hover:text-foreground border border-border/40 hover:border-primary/50 opacity-75 hover:opacity-100 hover:scale-105'
    )}
    aria-label={isOpen ? 'Cerrar chat' : 'Abrir chat'}
  >
    <motion.div
      animate={{ rotate: isOpen ? 45 : 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
    >
      {isOpen ? <X size={20} /> : <MessageCircle size={20} />}
    </motion.div>

    {unreadCount > 0 && !isOpen && (
      <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[11px] font-bold h-5 w-5 rounded-full flex items-center justify-center border-2 border-card shadow-sm animate-pulse z-10">
        {unreadCount > 99 ? '99+' : unreadCount}
      </span>
    )}
  </motion.button>
);
