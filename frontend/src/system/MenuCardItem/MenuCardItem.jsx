import React, { useState } from 'react';
import { FaListUl } from 'react-icons/fa';

const MenuCardItem = ({
	titulo = 'Titulo',
	descripcion = 'Descripcion',
	onClick,
	style,
}) => {
	const [isHovered, setIsHovered] = useState(false);
	const isInteractive = typeof onClick === 'function';

	const cardStyles = {
		...style,
		width: '220px',
		height: '140px',
		padding: '14px 16px 12px',
		boxSizing: 'border-box',
		borderRadius: '8px',
		border: '1px solid #dbe3ec',
		background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
		boxShadow: isHovered
			? '0 16px 32px rgba(15, 23, 42, 0.12), 0 3px 8px rgba(37, 99, 235, 0.12)'
			: '0 10px 22px rgba(15, 23, 42, 0.07), 0 1px 2px rgba(15, 23, 42, 0.04)',
		display: 'flex',
		flexDirection: 'column',
		justifyContent: 'flex-start',
		gap: '8px',
		position: 'relative',
		overflow: 'hidden',
		transition: 'transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease',
		transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
		cursor: isInteractive ? 'pointer' : 'default',
		userSelect: 'none',
	};

	const accentBarStyles = {
		position: 'absolute',
		top: 0,
		left: 0,
		width: '100%',
		height: '4px',
		background: 'linear-gradient(90deg, #2563eb 0%, #38bdf8 100%)',
	};

	const iconBadgeStyles = {
		position: 'absolute',
		top: '10px',
		right: '10px',
		width: '24px',
		height: '24px',
		borderRadius: '50%',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		backgroundColor: '#eff6ff',
		border: '1px solid #dbeafe',
	};

	const titleStyles = {
		margin: 0,
		fontSize: '15px',
		fontWeight: 600,
		lineHeight: 1.35,
		color: '#1f2937',
		letterSpacing: '0.01em',
		paddingRight: '32px',
	};

	const separatorStyles = {
		width: '100%',
		height: '1px',
		backgroundColor: '#e5e7eb',
	};

	const descriptionStyles = {
		margin: 0,
		fontSize: '12px',
		lineHeight: 1.55,
		color: '#6b7280',
		overflow: 'hidden',
		textOverflow: 'ellipsis',
		display: '-webkit-box',
		WebkitLineClamp: 4,
		WebkitBoxOrient: 'vertical',
	};

	return (
		<div
			style={cardStyles}
			onClick={onClick}
			onMouseEnter={() => setIsHovered(true)}
			onMouseLeave={() => setIsHovered(false)}
			role={isInteractive ? 'button' : undefined}
			tabIndex={isInteractive ? 0 : undefined}
			onKeyDown={(e) => {
				if (isInteractive && (e.key === 'Enter' || e.key === ' ')) {
					e.preventDefault();
					onClick(e);
				}
			}}
		>
			<div style={accentBarStyles} />
			<div style={iconBadgeStyles}>
				<FaListUl size={12} color="#0ea5e9" />
			</div>
			<p style={titleStyles}>{titulo}</p>
			<div style={separatorStyles} />
			<p style={descriptionStyles}>{descripcion}</p>
		</div>
	);
};

export default MenuCardItem;
