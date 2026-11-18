import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import { PublicLayout } from '@/src/components/layout/PublicLayout';

const HomePage = lazy(() =>
  import('@/src/pages/public/HomePage').then((m) => ({ default: m.HomePage }))
);
const ServicesPage = lazy(() =>
  import('@/src/pages/public/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const ServiceDetailPage = lazy(() =>
  import('@/src/pages/public/ServiceDetailPage').then((m) => ({ default: m.ServiceDetailPage }))
);
const PackagesPage = lazy(() =>
  import('@/src/pages/public/PackagesPage').then((m) => ({ default: m.PackagesPage }))
);
const PackageDetailPage = lazy(() =>
  import('@/src/pages/public/PackageDetailPage').then((m) => ({ default: m.PackageDetailPage }))
);
const BookingPage = lazy(() =>
  import('@/src/pages/public/BookingPage').then((m) => ({ default: m.BookingPage }))
);
const GalleryPage = lazy(() =>
  import('@/src/pages/public/GalleryPage').then((m) => ({ default: m.GalleryPage }))
);
const ReviewsPage = lazy(() =>
  import('@/src/pages/public/ReviewsPage').then((m) => ({ default: m.ReviewsPage }))
);
const AboutPage = lazy(() =>
  import('@/src/pages/public/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/src/pages/public/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PolicyPage = lazy(() =>
  import('@/src/pages/public/PolicyPage').then((m) => ({ default: m.PolicyPage }))
);

export const publicRoutes: RouteObject[] = [
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'services', element: <ServicesPage /> },
      { path: 'services/:slug', element: <ServiceDetailPage /> },
      { path: 'packages', element: <PackagesPage /> },
      { path: 'packages/:slug', element: <PackageDetailPage /> },
      { path: 'booking', element: <BookingPage /> },
      { path: 'gallery', element: <GalleryPage /> },
      { path: 'reviews', element: <ReviewsPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: 'terms', element: <PolicyPage slug="terms" /> },
      { path: 'privacy', element: <PolicyPage slug="privacy" /> },
      { path: 'cancellation', element: <PolicyPage slug="cancellation" /> },
    ],
  },
];
