import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '@/features/auth/model/useAuth';
import { useToast } from '@/app/providers/ToastContext';
import { cn } from '@/shared/ui/cn';
import { useFieldNode } from './FieldNodeSettings';
import { ChatComposer } from './chat-widget/ChatComposer';
import { ChatContactsList } from './chat-widget/ChatContactsList';
import { ChatHeader } from './chat-widget/ChatHeader';
import { ChatMessageList } from './chat-widget/ChatMessageList';
import { ChatToggleButton } from './chat-widget/ChatToggleButton';
import type { ChatWidgetProps } from './chat-widget/types';
import { useChatData } from './chat-widget/useChatData';
import { useChatLocation } from './chat-widget/useChatLocation';

export type { ChatWidgetProps };

export const ChatWidget: React.FC<ChatWidgetProps> = ({ hideToggleButton = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useAuth();
  const { showToast } = useToast();

  const chat = useChatData({ user, isOpen, setIsOpen, showToast });
  const fieldNode = useFieldNode(isOpen, () => {
    void chat.fetchContactsAndUnread();
  });
  const location = useChatLocation({
    user,
    selectedContact: chat.selectedContact,
    showToast,
  });

  if (!user) return null;

  return (
    <div className="fixed bottom-16 right-4 sm:right-6 z-[9998] flex flex-col items-end pointer-events-none transition-all duration-300">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.96 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={cn(
              'w-[calc(100vw-32px)] sm:w-[360px] md:w-[380px]',
              'bg-card/95 backdrop-blur-3xl',
              'border border-white/10 rounded-xl',
              'shadow-[0_20px_60px_rgba(0,0,0,0.4)]',
              'mb-2 overflow-hidden flex flex-col pointer-events-auto h-[500px]'
            )}
          >
            <ChatHeader
              selectedContact={chat.selectedContact}
              onBack={() => chat.setSelectedContact(null)}
              onClose={() => setIsOpen(false)}
            />

            <div className="flex-1 flex flex-col min-h-0 bg-transparent relative">
              {!chat.selectedContact ? (
                <ChatContactsList
                  contacts={chat.contacts}
                  fieldNode={fieldNode}
                  onSelectContact={chat.setSelectedContact}
                  showToast={showToast}
                />
              ) : (
                <>
                  <ChatMessageList
                    scrollRef={chat.scrollRef}
                    onScroll={chat.handleScroll}
                    loading={chat.loading}
                    loadingOlder={chat.loadingOlder}
                    messages={chat.messages}
                    currentUserId={Number(user.id)}
                    selectedContact={chat.selectedContact}
                  />
                  <ChatComposer
                    sending={chat.sending}
                    uploading={chat.uploading}
                    isLiveTracking={location.isLiveTracking}
                    isGettingLocation={location.isGettingLocation}
                    showLocationOptions={location.showLocationOptions}
                    onToggleLocationOptions={() => location.setShowLocationOptions((prev) => !prev)}
                    onCloseLocationOptions={() => location.setShowLocationOptions(false)}
                    onStopLiveLocation={location.handleStopLiveLocation}
                    onSendCurrentLocation={location.handleSendCurrentLocation}
                    onToggleLiveLocation={location.handleToggleLiveLocation}
                    onSendMessage={chat.sendMessage}
                  />
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!hideToggleButton && (
        <ChatToggleButton
          isOpen={isOpen}
          unreadCount={chat.unreadCount}
          onToggle={() => setIsOpen((prev) => !prev)}
        />
      )}
    </div>
  );
};
