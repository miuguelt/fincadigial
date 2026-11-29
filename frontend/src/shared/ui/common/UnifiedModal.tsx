import React from 'react';
import { GenericModal, ModalSize } from './GenericModal';

type ThemeColor = React.ComponentProps<typeof GenericModal>['themeColor'];

// Contexto para propagar cabecera, cuerpo y pie definidos declarativamente
const ModalContext = React.createContext<{
  title: React.ReactNode;
  setTitle: (t: React.ReactNode) => void;
  bodyClassName?: string;
  setBodyClassName: (c?: string) => void;
  footer?: React.ReactNode;
  setFooter: (f?: React.ReactNode) => void;
}>({
  title: '',
  setTitle: () => {},
  setBodyClassName: () => {},
  setFooter: () => {},
});

function normalizeSize(size?: ModalSize | string): ModalSize {
  if (!size) return '2xl';
  const allowed: ModalSize[] = ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl', 'full'];
  if (allowed.includes(size as ModalSize)) return size as ModalSize;
  // Mapear tamaños no soportados de HeroUI a tamaños unificados
  if (String(size).toLowerCase() === '4xl') return '4xl';
  return '2xl';
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  size?: ModalSize | string;
  description?: string;
  disableAnimations?: boolean;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerExtra?: React.ReactNode;
  icon?: React.ReactNode;
  themeColor?: ThemeColor;
  footer?: React.ReactNode;
  bodyClassName?: string;
  className?: string;
  children: React.ReactNode;
  variant?: 'default' | 'compact';
  fullScreen?: boolean;
  allowFullScreenToggle?: boolean;
  onFullScreenChange?: (next: boolean) => void;
  fullWidth?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  size,
  description,
  disableAnimations,
  title: propTitle,
  subtitle,
  headerExtra,
  icon,
  themeColor,
  footer: propFooter,
  bodyClassName: propBodyClassName,
  className,
  children,
  variant = 'default',
  fullScreen = false,
  allowFullScreenToggle = false,
  onFullScreenChange,
  fullWidth = false,
}) => {
  const [internalTitle, setInternalTitle] = React.useState<React.ReactNode>('');
  const [internalBodyClassName, setInternalBodyClassName] = React.useState<string | undefined>(undefined);
  const [internalFooter, setInternalFooter] = React.useState<React.ReactNode>(undefined);

  const contextValue = React.useMemo(
    () => ({
      title: internalTitle,
      setTitle: setInternalTitle,
      bodyClassName: internalBodyClassName,
      setBodyClassName: setInternalBodyClassName,
      footer: internalFooter,
      setFooter: setInternalFooter,
    }),
    [internalTitle, internalBodyClassName, internalFooter]
  );

  return (
    <ModalContext.Provider value={contextValue}>
      <GenericModal
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        title={propTitle || internalTitle}
        subtitle={subtitle}
        headerExtra={headerExtra}
        icon={icon}
        themeColor={themeColor}
        size={normalizeSize(size)}
        disableAnimations={!!disableAnimations}
        className={className}
        bodyClassName={propBodyClassName !== undefined ? propBodyClassName : internalBodyClassName}
        footer={propFooter !== undefined ? propFooter : internalFooter}
        description={description}
        variant={variant}
        fullScreen={fullScreen}
        fullWidth={fullWidth}
        allowFullScreenToggle={allowFullScreenToggle}
        onFullScreenChange={onFullScreenChange}
      >
        {children}
      </GenericModal>
    </ModalContext.Provider>
  );
};

export const ModalContent: React.FC<React.PropsWithChildren<{ className?: string }>> = ({ children }) => {
  // El contenido se renderiza directamente dentro del cuerpo del GenericModal
  return <>{children}</>;
};

export const ModalHeader: React.FC<React.PropsWithChildren<{ className?: string }>> = ({ children }) => {
  const { setTitle } = React.useContext(ModalContext);
  React.useEffect(() => {
    setTitle(children);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [children]);
  // GenericModal ya renderiza el header con el título; aquí no renderizamos nada extra
  return null;
};

export const ModalBody: React.FC<React.PropsWithChildren<{ className?: string }>> = ({
  children,
  className,
}) => {
  const { setBodyClassName } = React.useContext(ModalContext);
  React.useEffect(() => {
    setBodyClassName(className);
  }, [className, setBodyClassName]);
  React.useEffect(() => {
    return () => setBodyClassName(undefined);
  }, [setBodyClassName]);
  return <>{children}</>;
};

export const ModalFooter: React.FC<React.PropsWithChildren<{ className?: string }>> = ({
  children,
  className,
}) => {
  const { setFooter } = React.useContext(ModalContext);
  const content = React.useMemo(
    () => (className ? <div className={className}>{children}</div> : children),
    [children, className]
  );
  React.useEffect(() => {
    setFooter(content);
  }, [content, setFooter]);
  React.useEffect(() => {
    return () => setFooter(undefined);
  }, [setFooter]);
  return null;
};
