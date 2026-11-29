import type { ComponentProps, ReactNode } from "react";
import { GenericModal, type ModalSize } from "@/shared/ui/common/GenericModal";

type ThemeColor = ComponentProps<typeof GenericModal>["themeColor"];

interface CampesinoModalProps {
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

export function CampesinoModal({
	open,
	onClose,
	title,
	subtitle,
	size = "2xl",
	themeColor,
	icon = null,
	footer,
	children,
}: CampesinoModalProps) {
	return (
		<GenericModal
			isOpen={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) onClose();
			}}
			title={title}
			subtitle={subtitle}
			size={size}
			themeColor={themeColor}
			icon={icon}
			footer={footer}
		>
			{children}
		</GenericModal>
	);
}
