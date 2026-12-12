# InStyle Hub

A React Native e-commerce app built with Expo Router.

## Features

- **Home Screen**: Browse products by category with search functionality
- **Product Detail Page**: Complete product information with image gallery, size/color selection, and reviews
- **Responsive Design**: Uses custom responsive utilities for consistent sizing across devices
- **Theme Support**: Light and dark mode support with custom color schemes

## New Product Detail Page

The product detail page (`/app/productDetail.tsx`) includes:

### Components Created:

1. **ProductImageGallery** (`/components/ProductImageGallery.tsx`)

   - Horizontal scrollable image gallery
   - Thumbnail selection
   - Main image display

2. **SizeSelector** (`/components/SizeSelector.tsx`)

   - Size options with selection highlighting
   - Responsive button layout

3. **ColorSelector** (`/components/ColorSelector.tsx`)

   - Color circles with selection indicator
   - Dynamic color display

4. **StarRating** (`/components/StarRating.tsx`)

   - Custom star rating display
   - Configurable size and rating

5. **ReviewSection** (`/components/ReviewSection.tsx`)
   - Overall rating display
   - Sample review with images
   - Expandable review section

### Features:

- **Product Information**: Name, price, rating, stock status
- **Image Gallery**: Multiple product images with thumbnail navigation
- **Size Selection**: Interactive size buttons with selection state
- **Color Selection**: Color circles with visual selection indicator
- **Quantity Control**: Increment/decrement quantity with visual feedback
- **Product Description**: Detailed product information
- **Reviews Section**: Overall rating and sample review
- **Add to Cart**: Primary action button
- **Save Product**: Heart icon for saving products

### Navigation:

- Products from the home screen now navigate to the product detail page
- Back button for easy navigation
- Uses Expo Router for seamless navigation

### Styling:

- Uses the existing color scheme from `Colors.ts`
- Responsive design using `Responsive.ts` utilities
- Consistent with the app's design system
- Supports both light and dark themes

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm start
   ```

3. Navigate to the product detail page by tapping on any product card on the home screen.

## Project Structure

```
app/
├── productDetail.tsx          # Main product detail page
├── (tabs)/
│   └── index.tsx             # Home screen with product cards
components/
├── ProductImageGallery.tsx    # Image gallery component
├── SizeSelector.tsx          # Size selection component
├── ColorSelector.tsx         # Color selection component
├── StarRating.tsx           # Star rating component
├── ReviewSection.tsx        # Reviews section component
└── ProductCard.tsx          # Updated with navigation
constants/
├── Colors.ts                # Color scheme definitions
└── Responsive.ts           # Responsive utilities
```

## Design System

The product detail page follows the Figma design specifications with:

- Consistent spacing using responsive utilities
- Color scheme integration
- Typography using Poppins and SF Pro Display fonts
- Interactive elements with proper touch feedback
