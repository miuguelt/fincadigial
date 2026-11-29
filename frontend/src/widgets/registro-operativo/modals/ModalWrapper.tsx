import type { ComponentProps, ReactNode } from 'react';
import { GenericModal, type ModalSize } from '@/shared/ui/common/GenericModal';

type ThemeColor = ComponentProps<typeof GenericModal>['themeColor'];

interface ModalWrapperProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  size?: ModalSize;
  themeColor?: ThemeColor;
  icon?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function ModalWrapper({
  open,
  onClose,
  title,
  subtitle,
  size = 'xl',
  themeColor,
  icon,
  footer,
  children,
}: ModalWrapperProps) {
  return (
    <GenericModal
      isOpen={open}
      onOpenChange={(val) => {
        if (!val) onClose();
      }}
      title={title}
      subtitle={subtitle}
      size={size}
      themeColor={themeColor}
      icon={icon}
      footer={footer}
      enableBackdropBlur
    >
      {children}
    </GenericModal>
  );
}
