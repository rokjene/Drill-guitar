# Guitar Barre Chord Practice App

## Overview

A React-based web application designed to help guitarists practice barre chords with customizable timing and chord selection. The app displays random barre chords at user-defined intervals, tracks practice sessions, and provides statistics on practice performance. Built with a modern tech stack including React, TypeScript, Express.js, and PostgreSQL.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety and modern development practices
- **Routing**: Wouter for lightweight client-side routing
- **UI Components**: shadcn/ui component library built on Radix UI primitives for accessibility
- **Styling**: Tailwind CSS with custom design system supporting light/dark themes
- **State Management**: TanStack Query for server state management and local React state for UI interactions
- **Build Tool**: Vite for fast development and optimized production builds

### Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **API Design**: RESTful API with dedicated routes for practice sessions and chord management
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Storage Strategy**: In-memory storage implementation with interface for easy database migration
- **Middleware**: Express middleware for request logging, JSON parsing, and error handling

### Data Layer
- **Database**: PostgreSQL configured via Drizzle with migration support
- **Schema Design**: Practice sessions with embedded chord arrays, supporting various barre chord types
- **Connection**: Neon serverless PostgreSQL for scalable cloud hosting
- **Migration Strategy**: Drizzle Kit for schema versioning and database updates

### Design System
- **Color Palette**: Musical-themed colors (deep purple, warm guitar wood tones, practice green)
- **Typography**: Inter and Poppins fonts for readability during practice
- **Component Patterns**: Card-based layouts with generous spacing for practice-focused UI
- **Responsive Design**: Mobile-first approach with touch-friendly controls

### Practice Logic
- **Chord Generation**: Random selection from 12 tones and 8 barre chord types (6th/5th string variations)
- **Timer System**: Configurable intervals (1-10 seconds) with visual countdown
- **Session Tracking**: Start/stop functionality with persistent session storage
- **Statistics**: Real-time tracking of practice duration, chords played, and unique chord count
- **Chord Diagrams**: Optional visual guitar fingering diagrams with SVG rendering of guitar neck, fret positions, barre lines, and finger numbers

### Development Workflow
- **Type Safety**: Shared TypeScript schemas between frontend and backend
- **Hot Reload**: Vite development server with Express middleware integration
- **Path Aliases**: Configured for clean imports (@/, @shared/, @assets/)
- **Code Quality**: ESLint and TypeScript strict mode for consistency

## External Dependencies

### Core Framework Dependencies
- **React 18**: Modern React with concurrent features and hooks
- **Express.js**: Lightweight Node.js web framework
- **TypeScript**: Static typing for JavaScript development
- **Vite**: Next-generation frontend build tool

### Database & ORM
- **@neondatabase/serverless**: Neon PostgreSQL serverless driver
- **drizzle-orm**: Type-safe ORM with excellent TypeScript integration
- **drizzle-kit**: Database migration and introspection toolkit

### UI Component Libraries
- **@radix-ui/***: Comprehensive set of accessible, unstyled UI primitives
- **@tanstack/react-query**: Powerful data synchronization for server state
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Type-safe variant API for components

### Development & Build Tools
- **wouter**: Minimalist routing library for React
- **embla-carousel-react**: Touch-friendly carousel component
- **date-fns**: Modern JavaScript date utility library
- **zod**: TypeScript-first schema validation
- **lucide-react**: Beautiful, customizable SVG icons

### Styling & Theming
- **clsx**: Utility for constructing className strings conditionally
- **tailwind-merge**: Merge Tailwind CSS classes without style conflicts
- **autoprefixer**: PostCSS plugin for vendor prefixes

### Session Management
- **connect-pg-simple**: PostgreSQL session store for Express sessions
- **nanoid**: URL-safe, unique string ID generator

### Code Quality & Development
- **@replit/vite-plugin-runtime-error-modal**: Development error overlay
- **@replit/vite-plugin-cartographer**: Replit-specific development tools
- **@hookform/resolvers**: Validation resolvers for React Hook Form integration