export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface BookingsFilterParams {
  search?: string;
  status?: string;
  serviceId?: string;
  staffId?: string;
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'date' | 'price' | 'clientName' | 'bookingNumber';
  sortDir?: 'asc' | 'desc';
}

export type OrderTimeRangeFilter =
  | 'ALL'
  | 'TODAY'
  | 'YESTERDAY'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'MORNING'
  | 'EVENING'
  | 'CUSTOM';

export type OrderAssignedRangeFilter =
  | OrderTimeRangeFilter
  | 'UNASSIGNED';

export interface OrdersFilterParams {
  search?: string;
  source?: string;
  status?: string;
  paymentStatus?: string;
  invoiceFilter?: 'ALL' | 'WITH_INVOICE' | 'WITHOUT_INVOICE';
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
  createdRange?: OrderTimeRangeFilter;
  createdFrom?: string;
  createdTo?: string;
  assignedRange?: OrderAssignedRangeFilter;
  assignedFrom?: string;
  assignedTo?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'createdAt' | 'assignedAt' | 'total' | 'orderNumber';
  sortDir?: 'asc' | 'desc';
}

export type ClientSegmentId =
  | 'ALL'
  | 'CHAMPIONS'
  | 'LOYAL'
  | 'POTENTIAL'
  | 'NEW'
  | 'AT_RISK'
  | 'DORMANT';

export interface ClientsFilterParams {
  search?: string;
  tag?: string;
  cityId?: string;
  segment?: ClientSegmentId;
  page?: number;
  pageSize?: number;
}

export interface SearchResultGroup {
  type: 'CLIENT' | 'ORDER' | 'BOOKING' | 'SERVICE' | 'PAGE';
  label: string;
  items: {
    id: string;
    title: string;
    subtitle: string;
    route: string;
    badge?: string;
  }[];
}
