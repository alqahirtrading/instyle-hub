# Admin Invoice Management Screen - Implementation Prompt

## Context

I need to create an admin panel screen for managing invoices in my e-commerce platform. The system is built with:

- **Backend**: Supabase (PostgreSQL database)
- **Frontend**: React.js (for admin panel)
- **Database**: Invoices table already exists with the following structure

## Database Schema

The `invoices` table has the following structure:

```sql
CREATE TABLE invoices (
    id UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id),
    merchant_id UUID REFERENCES auth.users(id),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    invoice_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('pending', 'paid', 'overdue')),
    due_date DATE NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
);
```

## Required Features

### 1. Invoice List View

Create a comprehensive table/list view that displays:

- Invoice number (clickable to view details)
- Merchant name (from users table via merchant_id)
- Order number (from orders table via order_id)
- Invoice amount (formatted as currency)
- Status (with color-coded badges: green for paid, yellow for pending, red for overdue)
- Due date
- Payment date (if paid)
- Created date
- Actions column (View Details, Mark as Paid, etc.)

### 2. Filtering & Search

Implement filtering capabilities:

- **Status filter**: Dropdown/multi-select to filter by status (All, Pending, Paid, Overdue)
- **Date range filter**: Filter by due date range (start date, end date)
- **Merchant filter**: Search/select specific merchant
- **Search bar**: Search by invoice number, order number, or merchant name
- **Quick filters**: Buttons for "Overdue Invoices", "Due This Week", "Due This Month"

### 3. Sorting

Allow sorting by:

- Invoice number
- Amount (ascending/descending)
- Due date
- Payment date
- Created date
- Merchant name

### 4. Pagination

- Implement pagination (e.g., 20-50 invoices per page)
- Show total count of invoices
- Page navigation controls

### 5. Summary Statistics Dashboard

Display summary cards at the top:

- Total invoices count
- Total pending amount
- Total paid amount
- Total overdue amount
- Overdue invoices count
- Average invoice amount

### 6. Invoice Detail View

When clicking on an invoice, show a detailed modal/page with:

- Full invoice information
- Associated order details (order number, customer info, order items)
- Merchant information
- Payment history/timeline
- Ability to update invoice status
- Ability to manually mark as paid (with date picker)
- Notes/comments section (if needed)

### 7. Bulk Actions

- Select multiple invoices
- Bulk mark as paid
- Export selected invoices (CSV/PDF)
- Bulk status update

### 8. Export Functionality

- Export all filtered invoices to CSV
- Export invoice details to PDF
- Include date range in export filename

### 9. Admin Actions

- **Mark as Paid**: Manually mark invoice as paid (update status and payment_date)
- **Update Status**: Change invoice status (pending → paid, etc.)
- **Update Due Date**: Modify due date if needed
- **View Order**: Link to order details page
- **View Merchant**: Link to merchant profile

## Technical Requirements

### Supabase Queries

Use Supabase client to:

- Fetch invoices with joins to `orders` and `users` tables
- Filter and sort using Supabase query builder
- Update invoice status and payment_date
- Use RLS policies (ensure admin users have access)

### React Components

Create reusable components:

- `InvoiceTable` - Main table component
- `InvoiceFilters` - Filter panel
- `InvoiceSummaryCards` - Statistics cards
- `InvoiceDetailModal` - Detail view modal
- `StatusBadge` - Status indicator component
- `DateRangePicker` - Date filter component

### State Management

- Use React hooks (useState, useEffect) or state management library
- Handle loading states
- Handle error states
- Implement optimistic updates for status changes

### UI/UX Requirements

- Modern, clean design matching admin panel theme
- Responsive layout (works on desktop and tablet)
- Loading skeletons while fetching data
- Empty states when no invoices match filters
- Confirmation dialogs for status changes
- Toast notifications for success/error messages
- Accessible components (keyboard navigation, screen reader support)

### Performance

- Implement pagination to avoid loading all invoices at once
- Debounce search input
- Cache merchant names to avoid repeated lookups
- Optimize queries with proper indexes (already exist)

## Database Queries Needed

### Fetch Invoices with Filters

```sql
SELECT
    i.*,
    o.order_number,
    o.order_id as merchant_order_id,
    u.name as merchant_name,
    u.email as merchant_email
FROM invoices i
LEFT JOIN orders o ON i.order_id = o.id
LEFT JOIN users u ON i.merchant_id = u.id
WHERE
    (status = $status OR $status IS NULL)
    AND (due_date >= $start_date OR $start_date IS NULL)
    AND (due_date <= $end_date OR $end_date IS NULL)
    AND (merchant_id = $merchant_id OR $merchant_id IS NULL)
ORDER BY created_at DESC
LIMIT $limit OFFSET $offset;
```

### Update Invoice Status

```sql
UPDATE invoices
SET
    status = $new_status,
    payment_date = CASE WHEN $new_status = 'paid' THEN COALESCE(payment_date, NOW()) ELSE payment_date END,
    updated_at = NOW()
WHERE id = $invoice_id;
```

### Get Summary Statistics

```sql
SELECT
    COUNT(*) as total_invoices,
    COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
    COUNT(*) FILTER (WHERE status = 'paid') as paid_count,
    COUNT(*) FILTER (WHERE status = 'overdue') as overdue_count,
    SUM(invoice_amount) FILTER (WHERE status = 'pending') as total_pending_amount,
    SUM(invoice_amount) FILTER (WHERE status = 'paid') as total_paid_amount,
    SUM(invoice_amount) FILTER (WHERE status = 'overdue') as total_overdue_amount,
    AVG(invoice_amount) as average_amount
FROM invoices;
```

## RLS Policy Requirements

Ensure admin users can access all invoices. You may need to add an RLS policy like:

```sql
-- Allow admins to view all invoices
CREATE POLICY "Admins can view all invoices" ON invoices
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM users
            WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
    );

-- Allow admins to update invoices
CREATE POLICY "Admins can update invoices" ON invoices
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM users
            WHERE users.id = auth.uid()
            AND users.user_type = 'admin'
        )
    );
```

## Implementation Checklist

- [ ] Create invoice list page/component
- [ ] Implement filtering (status, date range, merchant, search)
- [ ] Implement sorting
- [ ] Add pagination
- [ ] Create summary statistics cards
- [ ] Build invoice detail modal/page
- [ ] Implement mark as paid functionality
- [ ] Add bulk actions
- [ ] Implement export to CSV
- [ ] Add loading and error states
- [ ] Style components to match admin panel theme
- [ ] Test all functionality
- [ ] Add RLS policies for admin access
- [ ] Optimize queries and performance

## Example UI Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Invoice Management                    [Export] [Refresh]     │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐      │
│  │ Total    │ │ Pending  │ │ Paid     │ │ Overdue   │      │
│  │ 1,234    │ │ $45,678  │ │ $123,456 │ │ $12,345   │      │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘      │
├─────────────────────────────────────────────────────────────┤
│  [All] [Pending] [Paid] [Overdue]  [Due This Week]          │
│  Search: [____________]  Merchant: [Select ▼]               │
│  Date Range: [Start] to [End]                               │
├─────────────────────────────────────────────────────────────┤
│  Invoice # │ Merchant │ Order # │ Amount │ Status │ Due    │
│  ──────────────────────────────────────────────────────────  │
│  INV-001   │ ABC Co   │ ORD-123 │ $500   │ Paid   │ 01/15  │
│  INV-002   │ XYZ Ltd  │ ORD-456 │ $750   │ Pending│ 02/20  │
│  INV-003   │ DEF Inc  │ ORD-789 │ $300   │ Overdue│ 01/10  │
│  ...                                                         │
├─────────────────────────────────────────────────────────────┤
│  Showing 1-20 of 1,234 invoices    [< Prev] [Next >]        │
└─────────────────────────────────────────────────────────────┘
```

## Additional Notes

- Invoice amounts are calculated from product prices only (excluding delivery fees and discounts)
- Invoices are automatically generated when orders are marked as completed
- Payment dates are automatically set when orders are paid
- Overdue status is determined by comparing due_date with current date
- Ensure all currency values are properly formatted
- Handle timezone conversions for dates appropriately
- Consider adding audit logging for admin actions on invoices
