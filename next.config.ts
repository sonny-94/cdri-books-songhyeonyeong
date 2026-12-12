import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // 컨테이너 배포용 최소 산출물. Dockerfile 은 프로젝트에서 추가한다.
  output: 'standalone',
  // 카카오 책 검색 썸네일
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'search1.kakaocdn.net' }],
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
