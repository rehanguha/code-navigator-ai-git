import React from 'react';

type GitlabIconProps = {
  size?: number;
  style?: React.CSSProperties;
};

const GitlabIcon = ({ size = 24, style }: GitlabIconProps) => {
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
        d="M23.353 11.44L20.07 3.297a.871.871 0 00-1.305-.315l-2.174 1.455-2.174-1.455a.871.871 0 00-1.305.315L10.66 11.44l-3.283-1.692a.75.75 0 00-1.061.107L.903 14.422a.75.75 0 00.274 1.24l4.34 1.967L3.275 21.72a.75.75 0 001.127.78l4.174-2.155 4.174 2.155a.75.75 0 001.127-.78l-1.962-3.091 4.34-1.967a.75.75 0 00.274-1.24l-5.414-4.407-1.962 3.091z"
        fill="#fc6d26"
      />
      <path
        d="M17.347 12.748l-1.962-3.091L12.382 12.44l-2.174 1.455 2.174-1.455 5.414-4.407 2.174 1.455-5.414 4.407z"
        fill="#e24329"
      />
    </svg>
  );
};

export default GitlabIcon;
