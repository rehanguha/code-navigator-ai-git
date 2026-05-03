import React from 'react';

type AtlassianIconProps = {
  size?: number;
  strokeWidth?: number;
  style?: React.CSSProperties;
};

const AtlassianIcon = ({ size = 24, strokeWidth = 1.5, style }: AtlassianIconProps) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={style}
    >
      <path
        d="M7.5 3L3 12h4.5l4.5-9H7.5z"
        fill="#0052CC"
        stroke="#0052CC"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M16.5 3L12 12h4.5l4.5-9H16.5z"
        fill="#0052CC"
        stroke="#0052CC"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M3 12L7.5 21h4.5l-4.5-9H3z"
        fill="#2684FF"
        stroke="#2684FF"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M12 12L16.5 21h4.5l-4.5-9H12z"
        fill="#2684FF"
        stroke="#2684FF"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default AtlassianIcon;
