import React, { useState, useEffect, useCallback } from 'react';
import { 
  Upload, 
  Plus, 
  Trash2, 
  PieChart as PieChartIcon, 
  List, 
  TrendingUp, 
  TrendingDown,
  DollarSign,
  Calendar,
  Store,
  Tag,
  Loader2,
  ChevronRight,
  FileText,
  Edit2,
  X,
  Settings,
  Palette,
  Wallet,
  History,
  ArrowRight,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Eye,
  EyeOff,
  Camera,
  Maximize2,
  Maximize,
  Minimize2,
  CheckCircle,
  AlertCircle,
  GripVertical,
  Lock,
  Unlock,
  RotateCcw
} from 'lucide-react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend,
  LineChart,
  Line,
  AreaChart,
  Area
} from 'recharts';
import { 
  DndContext, 
  closestCenter, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors, 
  DragEndEvent,
  DragOverlay,
  defaultDropAnimationSideEffects
} from '@dnd-kit/core';
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  verticalListSortingStrategy, 
  rectSortingStrategy,
  useSortable 
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'motion/react';
import { 
  format, 
  parseISO, 
  startOfMonth, 
  endOfMonth, 
  isWithinInterval, 
  subDays, 
  subMonths, 
  subYears,
  startOfYear,
  endOfYear,
  eachMonthOfInterval,
  eachDayOfInterval,
  isSameMonth,
  isSameYear,
  isSameDay
} from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { Transaction, Category, DEFAULT_COLORS, Asset, Liability, NetWorthSnapshot, NetWorthCategory } from './types';
import { processImage } from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface SortableDashboardItemProps {
  id: string;
  children: React.ReactNode;
  isCustomizing: boolean;
  className?: string;
}

interface DashboardItem {
  id: string;
  size: 'small' | 'medium' | 'large' | 'full';
}

function SortableDashboardItem({ id, size, children, isCustomizing, onResize, className }: SortableDashboardItemProps & { size: DashboardItem['size'], onResize?: () => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
  };

  const sizeClasses = {
    small: 'col-span-12 md:col-span-4',
    medium: 'col-span-12 md:col-span-6',
    large: 'col-span-12 md:col-span-8',
    full: 'col-span-12',
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative group",
        sizeClasses[size],
        isDragging && "opacity-50 scale-[1.02] shadow-2xl z-50",
        isCustomizing && !isDragging && "hover:ring-2 hover:ring-indigo-500/20 rounded-2xl transition-all",
        className
      )}
    >
      {isCustomizing && (
        <div className="absolute top-4 right-4 z-30 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onResize?.();
            }}
            className="p-2 bg-white border border-border rounded-lg shadow-sm hover:bg-gray-50 text-gray-400 hover:text-indigo-600 transition-colors flex items-center gap-1.5"
            title="Resize tile"
          >
            <Maximize2 size={14} />
            <span className="text-[10px] font-bold uppercase text-gray-500">{size[0]}</span>
          </button>
          <div 
            {...attributes} 
            {...listeners}
            className="p-2 bg-white border border-border rounded-lg shadow-sm cursor-grab active:cursor-grabbing hover:bg-gray-50"
            title="Drag to reorder"
          >
            <GripVertical size={16} className="text-gray-400" />
          </div>
        </div>
      )}
      {children}
    </div>
  );
}

type TimeRange = 'week' | 'month' | 'year' | 'all';

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [liabilities, setLiabilities] = useState<Liability[]>([]);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshot[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'transactions' | 'networth'>('dashboard');
  const [dragActive, setDragActive] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editingLiability, setEditingLiability] = useState<Liability | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isSnapshotModalOpen, setIsSnapshotModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: 'success' | 'error' } | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>('month');
  const [selectedDate, setSelectedDate] = useState(new Date(2026, 2, 4)); // Mar 4, 2026 based on context
  const [netWorthVisible, setNetWorthVisible] = useState(() => {
    const saved = localStorage.getItem('netWorthVisible');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('expandedCategories');
    return saved ? JSON.parse(saved) : {};
  });

  const [netWorthCategories, setNetWorthCategories] = useState<NetWorthCategory[]>([]);
  const [isNWCategoryModalOpen, setIsNWCategoryModalOpen] = useState(false);
  const [editingNWCategory, setEditingNWCategory] = useState<NetWorthCategory | null>(null);

  useEffect(() => {
    localStorage.setItem('expandedCategories', JSON.stringify(expandedCategories));
  }, [expandedCategories]);

  const [dashboardLayout, setDashboardLayout] = useState<DashboardItem[]>(() => {
    const saved = localStorage.getItem('dashboardLayout');
    const defaultLayout: DashboardItem[] = [
      { id: 'summary_income', size: 'small' },
      { id: 'summary_expense', size: 'small' },
      { id: 'summary_balance', size: 'small' },
      { id: 'networth_card', size: 'small' },
      { id: 'upload', size: 'medium' },
      { id: 'categories', size: 'medium' },
      { id: 'trends', size: 'medium' },
      { id: 'recent', size: 'medium' }
    ];
    if (!saved) return defaultLayout;
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string') return defaultLayout;
      return parsed;
    } catch {
      return defaultLayout;
    }
  });

  useEffect(() => {
    localStorage.setItem('netWorthVisible', JSON.stringify(netWorthVisible));
  }, [netWorthVisible]);

  useEffect(() => {
    localStorage.setItem('dashboardLayout', JSON.stringify(dashboardLayout));
  }, [dashboardLayout]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setDashboardLayout((items) => {
        const oldIndex = items.findIndex(i => i.id === active.id);
        const newIndex = items.findIndex(i => i.id === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleResize = (id: string) => {
    setDashboardLayout(prev => prev.map(item => {
      if (item.id !== id) return item;
      
      let allowed: DashboardItem['size'][] = ['small', 'medium', 'large', 'full'];
      if (id.startsWith('summary_') || id === 'networth_card') {
        allowed = ['small', 'medium'];
      } else {
        allowed = ['medium', 'large', 'full'];
      }

      const currentIndex = allowed.indexOf(item.size);
      const nextIndex = (currentIndex + 1) % allowed.length;
      return { ...item, size: allowed[nextIndex] };
    }));
  };

  const resetLayout = () => {
    setDashboardLayout([
      { id: 'summary_income', size: 'small' },
      { id: 'summary_expense', size: 'small' },
      { id: 'summary_balance', size: 'small' },
      { id: 'networth_card', size: 'small' },
      { id: 'upload', size: 'medium' },
      { id: 'categories', size: 'medium' },
      { id: 'trends', size: 'medium' },
      { id: 'recent', size: 'medium' }
    ]);
    showToast('Dashboard layout reset');
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTransactions = useCallback(async () => {
    try {
      const res = await fetch('/api/transactions');
      const data = await res.json();
      setTransactions(data);
    } catch (err) {
      console.error('Failed to fetch transactions', err);
    }
  }, []);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories');
      const data = await res.json();
      setCategories(data);
    } catch (err) {
      console.error('Failed to fetch categories', err);
    }
  }, []);

  const fetchAssets = useCallback(async () => {
    try {
      const res = await fetch('/api/assets');
      const data = await res.json();
      setAssets(data);
    } catch (err) {
      console.error('Failed to fetch assets', err);
    }
  }, []);

  const fetchLiabilities = useCallback(async () => {
    try {
      const res = await fetch('/api/liabilities');
      const data = await res.json();
      setLiabilities(data);
    } catch (err) {
      console.error('Failed to fetch liabilities', err);
    }
  }, []);

  const fetchSnapshots = useCallback(async () => {
    try {
      const res = await fetch('/api/snapshots');
      const data = await res.json();
      setSnapshots(data);
    } catch (err) {
      console.error('Failed to fetch snapshots', err);
    }
  }, []);

  const fetchNWCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/net-worth-categories');
      const data = await res.json();
      setNetWorthCategories(data);
    } catch (err) {
      console.error('Failed to fetch net worth categories', err);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
    fetchCategories();
    fetchAssets();
    fetchLiabilities();
    fetchSnapshots();
    fetchNWCategories();
  }, [fetchTransactions, fetchCategories, fetchAssets, fetchLiabilities, fetchSnapshots, fetchNWCategories]);

  const handleCreateNWCategory = async (name: string, icon: string, type: 'asset' | 'liability') => {
    try {
      await fetch('/api/net-worth-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, icon, type }),
      });
      fetchNWCategories();
    } catch (err) {
      console.error('Failed to create net worth category', err);
    }
  };

  const handleUpdateNWCategory = async (id: number, name: string, icon: string, type: 'asset' | 'liability') => {
    try {
      await fetch(`/api/net-worth-categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, icon, type }),
      });
      fetchNWCategories();
    } catch (err) {
      console.error('Failed to update net worth category', err);
    }
  };

  const handleDeleteNWCategory = async (id: number) => {
    try {
      const res = await fetch(`/api/net-worth-categories/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const error = await res.json();
        showToast(error.error || 'Failed to delete category', 'error');
        return;
      }
      fetchNWCategories();
      showToast('Category deleted');
    } catch (err) {
      console.error('Failed to delete net worth category', err);
    }
  };

  const categoryColorMap = categories.reduce((acc, cat) => {
    acc[cat.name] = cat.color;
    return acc;
  }, {} as Record<string, string>);

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;
        const results = await processImage(base64, file.type, categories.map(c => c.name));
        
        // Save each extracted transaction
        for (const tx of results) {
          await fetch('/api/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(tx),
          });
        }
        fetchTransactions();
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('Upload failed', err);
    } finally {
      setIsUploading(false);
    }
  };

  const updateTransaction = async (tx: Transaction) => {
    if (tx.id) {
      try {
        await fetch(`/api/transactions/${tx.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tx),
        });
        fetchTransactions();
        setEditingTransaction(null);
      } catch (err) {
        console.error('Update failed', err);
      }
    } else {
      try {
        await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tx),
        });
        fetchTransactions();
        setEditingTransaction(null);
      } catch (err) {
        console.error('Create failed', err);
      }
    }
  };

  const deleteTransaction = async (id: number) => {
    try {
      await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
      fetchTransactions();
    } catch (err) {
      console.error('Delete failed', err);
    }
  };

  const handleCreateCategory = async (name: string, color: string, type: 'income' | 'expense' | 'both') => {
    try {
      await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, type }),
      });
      fetchCategories();
    } catch (err) {
      console.error('Failed to create category', err);
    }
  };

  const handleUpdateCategory = async (id: number, name: string, color: string, type: 'income' | 'expense' | 'both') => {
    try {
      await fetch(`/api/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, type }),
      });
      fetchCategories();
      fetchTransactions(); // Transactions might need re-rendering if category name changed
    } catch (err) {
      console.error('Failed to update category', err);
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const error = await res.json();
        alert(error.error || 'Failed to delete category');
        return;
      }
      fetchCategories();
    } catch (err) {
      console.error('Failed to delete category', err);
    }
  };

  const toggleCategory = (category: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const updateAsset = async (asset: Asset) => {
    const method = asset.id ? 'PUT' : 'POST';
    const url = asset.id ? `/api/assets/${asset.id}` : '/api/assets';
    try {
      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset),
      });
      fetchAssets();
      setEditingAsset(null);
      showToast(asset.id ? 'Asset updated' : 'Asset added');
    } catch (err) {
      console.error('Asset update failed', err);
      showToast('Failed to save asset', 'error');
    }
  };

  const deleteAsset = async (id: number) => {
    try {
      await fetch(`/api/assets/${id}`, { method: 'DELETE' });
      fetchAssets();
    } catch (err) {
      console.error('Asset delete failed', err);
    }
  };

  const updateLiability = async (liability: Liability) => {
    const method = liability.id ? 'PUT' : 'POST';
    const url = liability.id ? `/api/liabilities/${liability.id}` : '/api/liabilities';
    try {
      await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(liability),
      });
      fetchLiabilities();
      setEditingLiability(null);
      showToast(liability.id ? 'Liability updated' : 'Liability added');
    } catch (err) {
      console.error('Liability update failed', err);
      showToast('Failed to save liability', 'error');
    }
  };

  const deleteLiability = async (id: number) => {
    try {
      await fetch(`/api/liabilities/${id}`, { method: 'DELETE' });
      fetchLiabilities();
    } catch (err) {
      console.error('Liability delete failed', err);
    }
  };

  const createSnapshot = async (notes: string, date?: string) => {
    try {
      await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes, date }),
      });
      fetchSnapshots();
      setIsSnapshotModalOpen(false);
      showToast('Snapshot created successfully!');
    } catch (err) {
      console.error('Snapshot creation failed', err);
      showToast('Failed to create snapshot', 'error');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const filteredTransactions = transactions.filter(t => {
    const date = parseISO(t.date);
    if (timeRange === 'week') {
      const start = subDays(selectedDate, 6);
      return isWithinInterval(date, { start, end: selectedDate });
    }
    if (timeRange === 'month') {
      return isSameMonth(date, selectedDate);
    }
    if (timeRange === 'year') {
      return isSameYear(date, selectedDate);
    }
    return true;
  });

  const periodLabel = (() => {
    if (timeRange === 'week') {
      const start = subDays(selectedDate, 6);
      return `Week of ${format(start, 'MMM d')} - ${format(selectedDate, 'MMM d, yyyy')}`;
    }
    if (timeRange === 'month') {
      return format(selectedDate, 'MMMM yyyy');
    }
    return format(selectedDate, 'yyyy');
  })();

  const totalIncome = filteredTransactions
    .filter(t => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalExpenses = filteredTransactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);

  const balance = totalIncome - totalExpenses;

  const categoryData = categories.map(cat => ({
    name: cat.name,
    value: filteredTransactions
      .filter(t => t.category === cat.name)
      .reduce((acc, t) => acc + t.amount, 0)
  })).filter(d => d.value > 0);

  const totalAssets = assets.reduce((acc, a) => acc + a.balance, 0);
  const totalLiabilities = liabilities.reduce((acc, l) => acc + l.balance, 0);
  const netWorth = totalAssets - totalLiabilities;

  const latestSnapshot = snapshots[0];
  const previousSnapshot = snapshots[1];

  const calculateChange = (current: number, previous: number) => {
    if (!previous) return 0;
    return ((current - previous) / previous) * 100;
  };

  const netWorthChange = latestSnapshot && previousSnapshot 
    ? calculateChange(latestSnapshot.net_worth, previousSnapshot.net_worth)
    : 0;

  const assetsChange = latestSnapshot && previousSnapshot 
    ? calculateChange(latestSnapshot.total_assets, previousSnapshot.total_assets)
    : 0;

  const liabilitiesChange = latestSnapshot && previousSnapshot 
    ? calculateChange(latestSnapshot.total_liabilities, previousSnapshot.total_liabilities)
    : 0;

  const filteredSnapshots = snapshots.filter(s => {
    const date = parseISO(s.date);
    if (timeRange === 'year') return isSameYear(date, selectedDate);
    if (timeRange === 'month') return isSameMonth(date, selectedDate);
    return true;
  });

  const blurClass = netWorthVisible ? 'blur-none' : 'blur-md filter select-none pointer-events-none';
  const transitionClass = 'transition-all duration-300';

  const trendData = (() => {
    if (timeRange === 'week') {
      return eachDayOfInterval({ start: subDays(selectedDate, 6), end: selectedDate }).map(date => {
        const dayTxs = transactions.filter(t => isSameDay(parseISO(t.date), date));
        return {
          label: format(date, 'EEE'),
          expense: dayTxs.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0),
          income: dayTxs.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0)
        };
      });
    }
    if (timeRange === 'month') {
      return eachDayOfInterval({ start: startOfMonth(selectedDate), end: endOfMonth(selectedDate) }).map(date => {
        const dayTxs = transactions.filter(t => isSameDay(parseISO(t.date), date));
        return {
          label: format(date, 'dd'),
          expense: dayTxs.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0),
          income: dayTxs.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0)
        };
      });
    }
    return eachMonthOfInterval({ start: startOfYear(selectedDate), end: endOfYear(selectedDate) }).map(date => {
      const monthTxs = transactions.filter(t => isSameMonth(parseISO(t.date), date));
      return {
        label: format(date, 'MMM'),
        expense: monthTxs.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0),
        income: monthTxs.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0)
      };
    });
  })();

  const openManualEntry = () => {
    setEditingTransaction({
      date: format(new Date(), 'yyyy-MM-dd'),
      store: '',
      item: '',
      amount: 0,
      category: 'Other',
      type: 'expense'
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Navigation */}
      <nav className="border-b border-border bg-white sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
                <DollarSign size={20} />
              </div>
              <span className="text-xl font-bold tracking-tight">SpendWise</span>
            </div>
            
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsCategoryModalOpen(true)}
                className="p-2 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded-xl transition-all"
                title="Manage Categories"
              >
                <Settings size={20} />
              </button>
              <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
                    activeTab === 'dashboard' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('transactions')}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
                    activeTab === 'transactions' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  Transactions
                </button>
                <button
                  onClick={() => setActiveTab('networth')}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-sm font-medium transition-all",
                    activeTab === 'networth' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                  )}
                >
                  Net Worth
                </button>
              </div>
              <button 
                onClick={openManualEntry}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-sm"
              >
                <Plus size={18} />
                <span className="hidden sm:inline">Add Entry</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {/* Header & Time Filter */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Financial Overview</h1>
            <p className="text-gray-500">Showing {filteredTransactions.length} transactions for {periodLabel}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {activeTab === 'dashboard' && (
              <div className="flex items-center gap-2 mr-2">
                {isCustomizing && (
                  <button
                    onClick={resetLayout}
                    className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all border border-transparent hover:border-border"
                    title="Reset Layout"
                  >
                    <RotateCcw size={18} />
                  </button>
                )}
                <button
                  onClick={() => setIsCustomizing(!isCustomizing)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all shadow-sm border",
                    isCustomizing 
                      ? "bg-indigo-600 border-indigo-600 text-white" 
                      : "bg-white border-border text-gray-700 hover:bg-gray-50"
                  )}
                >
                  {isCustomizing ? (
                    <><Unlock size={18} /> Unlock Layout</>
                  ) : (
                    <><Lock size={18} /> Lock Layout</>
                  )}
                </button>
              </div>
            )}
            <div className="flex gap-1 bg-white border border-border p-1 rounded-xl shadow-sm">
              {(['week', 'month', 'year'] as TimeRange[]).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all",
                    timeRange === range ? "bg-indigo-600 text-white" : "text-gray-500 hover:bg-gray-50"
                  )}
                >
                  {range}
                </button>
              ))}
            </div>

            {/* Advanced Pickers */}
            <div className="flex items-center gap-2 bg-white border border-border px-3 py-1.5 rounded-xl shadow-sm">
              {timeRange === 'week' && (
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => setSelectedDate(subDays(selectedDate, 7))}
                    className="p-1 hover:bg-gray-100 rounded-lg text-gray-500"
                  >
                    <ChevronRight className="rotate-180" size={16} />
                  </button>
                  <span className="text-sm font-medium text-gray-700 min-w-[140px] text-center">
                    {format(subDays(selectedDate, 6), 'MMM d')} - {format(selectedDate, 'MMM d')}
                  </span>
                  <button 
                    onClick={() => setSelectedDate(new Date(Math.min(new Date(2026, 2, 4).getTime(), subDays(selectedDate, -7).getTime())))}
                    className="p-1 hover:bg-gray-100 rounded-lg text-gray-500 disabled:opacity-30"
                    disabled={isSameDay(selectedDate, new Date(2026, 2, 4))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}

              {timeRange === 'month' && (
                <div className="flex items-center gap-2">
                  <select 
                    value={selectedDate.getMonth()}
                    onChange={(e) => {
                      const newDate = new Date(selectedDate);
                      newDate.setMonth(parseInt(e.target.value));
                      setSelectedDate(newDate);
                    }}
                    className="text-sm font-medium bg-transparent outline-none cursor-pointer text-gray-700"
                  >
                    {Array.from({ length: 12 }).map((_, i) => (
                      <option key={i} value={i}>{format(new Date(2026, i, 1), 'MMMM')}</option>
                    ))}
                  </select>
                  <select 
                    value={selectedDate.getFullYear()}
                    onChange={(e) => {
                      const newDate = new Date(selectedDate);
                      newDate.setFullYear(parseInt(e.target.value));
                      setSelectedDate(newDate);
                    }}
                    className="text-sm font-medium bg-transparent outline-none cursor-pointer text-gray-700"
                  >
                    {Array.from({ length: 11 }).map((_, i) => {
                      const year = 2026 - 5 + i;
                      return <option key={year} value={year}>{year}</option>;
                    })}
                  </select>
                </div>
              )}

              {timeRange === 'year' && (
                <select 
                  value={selectedDate.getFullYear()}
                  onChange={(e) => {
                    const newDate = new Date(selectedDate);
                    newDate.setFullYear(parseInt(e.target.value));
                    setSelectedDate(newDate);
                  }}
                  className="text-sm font-medium bg-transparent outline-none cursor-pointer text-gray-700"
                >
                  {Array.from({ length: 11 }).map((_, i) => {
                    const year = 2026 - 5 + i;
                    return <option key={year} value={year}>{year}</option>;
                  })}
                </select>
              )}
            </div>
          </div>
        </div>

        {/* Dashboard Content */}
        {activeTab === 'dashboard' ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={dashboardLayout.map(i => i.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-12 gap-6">
                {dashboardLayout.map(({ id, size }) => {
                  if (id === 'summary_income') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                              <TrendingUp size={24} />
                            </div>
                            <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">Income</span>
                          </div>
                          <h3 className="text-gray-500 text-sm font-medium">Total Income</h3>
                          <p className="text-3xl font-bold mt-1">${totalIncome.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                        </motion.div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'summary_expense') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.1 }}
                          className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                              <TrendingDown size={24} />
                            </div>
                            <span className="text-xs font-medium text-rose-600 bg-rose-50 px-2 py-1 rounded-full">Expenses</span>
                          </div>
                          <h3 className="text-gray-500 text-sm font-medium">Total Expenses</h3>
                          <p className="text-3xl font-bold mt-1">${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                        </motion.div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'summary_balance') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.2 }}
                          className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                              <DollarSign size={24} />
                            </div>
                            <span className="text-xs font-medium text-indigo-600 bg-indigo-50 px-2 py-1 rounded-full">Balance</span>
                          </div>
                          <h3 className="text-gray-500 text-sm font-medium">Net Balance</h3>
                          <p className={cn(
                            "text-3xl font-bold mt-1",
                            balance >= 0 ? "text-emerald-600" : "text-rose-600"
                          )}>${balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                        </motion.div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'networth_card') {
                    const latestSnapshot = snapshots.length > 0 ? snapshots[0] : null;
                    const previousSnapshot = snapshots.length > 1 ? snapshots[1] : null;
                    const nwChange = latestSnapshot && previousSnapshot 
                      ? ((latestSnapshot.net_worth - previousSnapshot.net_worth) / Math.abs(previousSnapshot.net_worth || 1)) * 100
                      : 0;
                    
                    const sparklineData = [...snapshots].slice(0, 6).reverse().map(s => ({ value: s.net_worth }));

                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <div className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100 shadow-sm h-full flex flex-col">
                          <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold flex items-center gap-2 text-indigo-900">
                              <Wallet size={20} className="text-indigo-600" />
                              Net Worth
                            </h3>
                            <button
                              onClick={() => setNetWorthVisible(!netWorthVisible)}
                              className="p-1.5 hover:bg-white/50 rounded-lg text-indigo-400 transition-colors"
                            >
                              {netWorthVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                            </button>
                          </div>
                          
                          {latestSnapshot ? (
                            <div className="flex-1 flex flex-col">
                              <div className="flex items-baseline gap-2 mb-1">
                                <p className={cn("text-3xl font-bold text-indigo-900", blurClass, transitionClass)}>
                                  ${latestSnapshot.net_worth.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                                </p>
                                {nwChange !== 0 && (
                                  <span className={cn(
                                    "text-xs font-medium flex items-center gap-0.5",
                                    nwChange > 0 ? "text-emerald-600" : "text-rose-600"
                                  )}>
                                    {nwChange > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                                    {Math.abs(nwChange).toFixed(1)}%
                                  </span>
                                )}
                              </div>
                              
                              <div className="grid grid-cols-2 gap-3 mt-4">
                                <div className="p-2 bg-white/60 rounded-xl border border-indigo-100/50">
                                  <p className="text-[10px] uppercase tracking-wider text-indigo-500 font-bold mb-0.5">Assets</p>
                                  <p className={cn("text-sm font-bold text-indigo-900", blurClass, transitionClass)}>
                                    ${latestSnapshot.total_assets.toLocaleString()}
                                  </p>
                                </div>
                                <div className="p-2 bg-white/60 rounded-xl border border-indigo-100/50">
                                  <p className="text-[10px] uppercase tracking-wider text-rose-500 font-bold mb-0.5">Liabilities</p>
                                  <p className={cn("text-sm font-bold text-indigo-900", blurClass, transitionClass)}>
                                    ${latestSnapshot.total_liabilities.toLocaleString()}
                                  </p>
                                </div>
                              </div>

                              <div className="mt-auto pt-6">
                                <div className="h-12 w-full">
                                  <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={sparklineData}>
                                      <defs>
                                        <linearGradient id="colorNw" x1="0" y1="0" x2="0" y2="1">
                                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                      </defs>
                                      <Area 
                                        type="monotone" 
                                        dataKey="value" 
                                        stroke="#6366f1" 
                                        fillOpacity={1} 
                                        fill="url(#colorNw)" 
                                        strokeWidth={2}
                                      />
                                    </AreaChart>
                                  </ResponsiveContainer>
                                </div>
                                <button 
                                  onClick={() => setActiveTab('networth')}
                                  className="w-full mt-4 text-xs font-medium text-indigo-600 hover:text-indigo-700 flex items-center justify-center gap-1 group"
                                >
                                  View Details 
                                  <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
                              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mb-3 shadow-sm">
                                <Camera size={20} className="text-indigo-400" />
                              </div>
                              <p className="text-sm font-medium text-indigo-900">No snapshots yet</p>
                              <p className="text-xs text-indigo-500 mt-1 mb-4">Track your wealth over time</p>
                              <button
                                onClick={() => setActiveTab('networth')}
                                className="text-xs bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-200"
                              >
                                Take First Snapshot
                              </button>
                            </div>
                          )}
                        </div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'upload') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <div 
                          onDragEnter={handleDrag}
                          onDragLeave={handleDrag}
                          onDragOver={handleDrag}
                          onDrop={handleDrop}
                          className={cn(
                            "relative border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center transition-all h-full",
                            dragActive ? "border-indigo-500 bg-indigo-50" : "border-gray-300 bg-white",
                            isUploading && "opacity-50 pointer-events-none"
                          )}
                        >
                          {isUploading ? (
                            <div className="flex flex-col items-center">
                              <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
                              <p className="text-lg font-medium text-gray-900">AI is processing...</p>
                            </div>
                          ) : (
                            <>
                              <div className="w-16 h-16 bg-indigo-600 text-white rounded-full flex items-center justify-center mb-4 shadow-lg shadow-indigo-200">
                                <Upload size={32} />
                              </div>
                              <h3 className="text-xl font-bold text-gray-900">Upload Receipt or Statement</h3>
                              <p className="text-gray-500 text-center text-sm mt-3 max-w-[280px] leading-relaxed">
                                Drag and drop your screenshot or statement here, or click to select a file.
                              </p>
                              <input 
                                type="file" 
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                                accept="image/*,application/pdf"
                              />
                            </>
                          )}
                        </div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'categories') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full">
                          <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                              <PieChartIcon size={20} className="text-indigo-600" />
                              Category Mix
                            </h3>
                          </div>
                          <div className="h-[250px] flex items-center justify-center relative">
                            {categoryData.length > 0 ? (
                              <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                  <Pie
                                    data={categoryData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                  >
                                    {categoryData.map((entry, index) => (
                                      <Cell key={`cell-${index}`} fill={categoryColorMap[entry.name] || DEFAULT_COLORS[index % DEFAULT_COLORS.length]} />
                                    ))}
                                  </Pie>
                                  <Tooltip 
                                    formatter={(value: number) => `$${value.toLocaleString()}`}
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                  />
                                  <Legend verticalAlign="bottom" height={36}/>
                                </PieChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="text-center">
                                <PieChartIcon size={48} className="mx-auto text-gray-200 mb-2" />
                                <p className="text-sm text-gray-400 font-medium">(No data)</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'trends') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full">
                          <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                              <TrendingUpIcon size={20} className="text-indigo-600" />
                              Spending Trends
                            </h3>
                          </div>
                          <div className="h-[250px] flex items-center justify-center relative">
                            {trendData.some(d => d.expense > 0 || d.income > 0) ? (
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={trendData}>
                                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} />
                                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#9ca3af' }} tickFormatter={(value) => `$${value}`} />
                                  <Tooltip 
                                    cursor={{ fill: '#f3f4f6' }}
                                    formatter={(value: number) => `$${value.toLocaleString()}`}
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                  />
                                  <Bar dataKey="expense" fill="#f43f5e" radius={[4, 4, 0, 0]} name="Expenses" />
                                  <Bar dataKey="income" fill="#10b981" radius={[4, 4, 0, 0]} name="Income" />
                                </BarChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="text-center">
                                <TrendingUpIcon size={48} className="mx-auto text-gray-200 mb-2" />
                                <p className="text-sm text-gray-400 font-medium">(No data)</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </SortableDashboardItem>
                    );
                  }

                  if (id === 'recent') {
                    return (
                      <SortableDashboardItem key={id} id={id} size={size} isCustomizing={isCustomizing} onResize={() => handleResize(id)}>
                        <div className="bg-white p-6 rounded-2xl border border-border shadow-sm h-full">
                          <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                              <History size={20} className="text-indigo-600" />
                              Recent Activity
                            </h3>
                            <button 
                              onClick={() => setActiveTab('transactions')}
                              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                            >
                              View All
                            </button>
                          </div>
                          <div className="space-y-4">
                            {filteredTransactions.slice(0, 6).map((tx) => (
                              <div key={tx.id} className="flex items-center justify-between group/item">
                                <div className="flex items-center gap-3">
                                  <div className={cn(
                                    "w-10 h-10 rounded-xl flex items-center justify-center",
                                    tx.type === 'income' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                                  )}>
                                    {tx.type === 'income' ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-gray-900">{tx.store || tx.item}</p>
                                    <p className="text-xs text-gray-500">{format(parseISO(tx.date), 'MMM d, yyyy')}</p>
                                  </div>
                                </div>
                                <p className={cn(
                                  "text-sm font-bold",
                                  tx.type === 'income' ? "text-emerald-600" : "text-gray-900"
                                )}>
                                  {tx.type === 'income' ? '+' : '-'}${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </p>
                              </div>
                            ))}
                            {filteredTransactions.length === 0 && (
                              <div className="py-8 text-center text-gray-400">
                                <p className="text-sm">No transactions found</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </SortableDashboardItem>
                    );
                  }

                  return null;
                })}
              </div>
            </SortableContext>
          </DndContext>
        ) : activeTab === 'transactions' ? (
          <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
            <div className="p-6 border-b border-border flex justify-between items-center bg-gray-50/50">
              <h3 className="text-lg font-semibold">All Transactions</h3>
              <div className="flex gap-2">
                {/* Manual entry button already in nav */}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50/50">
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Merchant / Item</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4 text-right">Amount</th>
                    <th className="px-6 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <AnimatePresence>
                    {filteredTransactions.map((tx) => (
                      <motion.tr 
                        key={tx.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="data-row"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Calendar size={14} />
                            {format(parseISO(tx.date), 'MMM dd, yyyy')}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-gray-900">{tx.store || 'N/A'}</span>
                            <span className="text-xs text-gray-500 truncate max-w-[200px]">{tx.item}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={cn(
                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                            "bg-indigo-50 text-indigo-700"
                          )}>
                            {tx.category}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <span className={cn(
                            "text-sm font-bold",
                            tx.type === 'income' ? "text-emerald-600" : "text-gray-900"
                          )}>
                            {tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => setEditingTransaction(tx)}
                              className="text-gray-400 hover:text-indigo-600 transition-colors p-1"
                            >
                              <Edit2 size={18} />
                            </button>
                            <button 
                              onClick={() => tx.id && deleteTransaction(tx.id)}
                              className="text-gray-400 hover:text-rose-600 transition-colors p-1"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
              {filteredTransactions.length === 0 && (
                <div className="text-center py-20 bg-white">
                  <FileText size={48} className="mx-auto text-gray-200 mb-4" />
                  <p className="text-gray-500 font-medium">No transactions found for this period</p>
                  <p className="text-sm text-gray-400 mt-1">Try selecting a different time range or upload a receipt</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-8 pb-20">
            {/* Net Worth Header with Privacy Toggle */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Net Worth Overview</h1>
                <p className="text-gray-500">Track your long-term financial growth and stability.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {/* Time Filter */}
                <div className="flex bg-gray-100 p-1 rounded-xl">
                  <button
                    onClick={() => setTimeRange('month')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-medium transition-all",
                      timeRange === 'month' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                    )}
                  >
                    Month
                  </button>
                  <button
                    onClick={() => setTimeRange('year')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-medium transition-all",
                      timeRange === 'year' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                    )}
                  >
                    Year
                  </button>
                  <button
                    onClick={() => setTimeRange('all')}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-medium transition-all",
                      timeRange === 'all' ? "bg-white shadow-sm text-indigo-600" : "text-gray-500 hover:text-gray-700"
                    )}
                  >
                    All
                  </button>
                </div>

                {timeRange !== 'all' && (
                  <div className="flex items-center gap-2 bg-white border border-border px-3 py-1.5 rounded-xl shadow-sm">
                    <Calendar size={14} className="text-indigo-600" />
                    {timeRange === 'month' && (
                      <select 
                        value={selectedDate.getMonth()}
                        onChange={(e) => {
                          const newDate = new Date(selectedDate);
                          newDate.setMonth(parseInt(e.target.value));
                          setSelectedDate(newDate);
                        }}
                        className="text-xs font-medium bg-transparent outline-none cursor-pointer text-gray-700"
                      >
                        {Array.from({ length: 12 }).map((_, i) => (
                          <option key={i} value={i}>{format(new Date(2026, i, 1), 'MMMM')}</option>
                        ))}
                      </select>
                    )}
                    <select 
                      value={selectedDate.getFullYear()}
                      onChange={(e) => {
                        const newDate = new Date(selectedDate);
                        newDate.setFullYear(parseInt(e.target.value));
                        setSelectedDate(newDate);
                      }}
                      className="text-xs font-medium bg-transparent outline-none cursor-pointer text-gray-700"
                    >
                      {Array.from({ length: 11 }).map((_, i) => {
                        const year = 2026 - 5 + i;
                        return <option key={year} value={year}>{year}</option>;
                      })}
                    </select>
                  </div>
                )}

                <button
                  onClick={() => setNetWorthVisible(!netWorthVisible)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all shadow-sm border",
                    netWorthVisible 
                      ? "bg-white border-border text-gray-700 hover:bg-gray-50" 
                      : "bg-indigo-50 border-indigo-200 text-indigo-700"
                  )}
                >
                  {netWorthVisible ? (
                    <><Eye size={18} /> 👁️ Visible</>
                  ) : (
                    <><EyeOff size={18} /> 👁️🗨️ Hidden</>
                  )}
                </button>
              </div>
            </div>

            {/* Net Worth Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-6 rounded-2xl border border-border shadow-sm"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                    <TrendingUpIcon size={24} />
                  </div>
                  {assetsChange !== 0 && (
                    <span className={cn(
                      "text-xs font-medium px-2 py-1 rounded-full",
                      assetsChange > 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}>
                      {assetsChange > 0 ? '+' : ''}{assetsChange.toFixed(1)}%
                    </span>
                  )}
                </div>
                <h3 className="text-gray-500 text-sm font-medium">Total Assets</h3>
                <p className={cn("text-3xl font-bold mt-1", blurClass, transitionClass)}>
                  ${totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-white p-6 rounded-2xl border border-border shadow-sm"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                    <TrendingDownIcon size={24} />
                  </div>
                  {liabilitiesChange !== 0 && (
                    <span className={cn(
                      "text-xs font-medium px-2 py-1 rounded-full",
                      liabilitiesChange < 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}>
                      {liabilitiesChange > 0 ? '+' : ''}{liabilitiesChange.toFixed(1)}%
                    </span>
                  )}
                </div>
                <h3 className="text-gray-500 text-sm font-medium">Total Liabilities</h3>
                <p className={cn("text-3xl font-bold mt-1", blurClass, transitionClass)}>
                  ${totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white p-6 rounded-2xl border border-border shadow-sm"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Wallet size={24} />
                  </div>
                  {netWorthChange !== 0 && (
                    <span className={cn(
                      "text-xs font-medium px-2 py-1 rounded-full",
                      netWorthChange > 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    )}>
                      {netWorthChange > 0 ? '+' : ''}{netWorthChange.toFixed(1)}%
                    </span>
                  )}
                </div>
                <h3 className="text-gray-500 text-sm font-medium">Net Worth</h3>
                <p className={cn(
                  "text-3xl font-bold mt-1",
                  blurClass, transitionClass,
                  netWorth >= 0 ? "text-indigo-600" : "text-rose-600"
                )}>
                  ${netWorth.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </motion.div>
            </div>

            {/* Net Worth Dashboard */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                {/* Net Worth History Chart */}
                <div className="bg-white p-6 rounded-2xl border border-border shadow-sm">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                      <History size={20} className="text-indigo-600" />
                      Financial Trends
                    </h3>
                  </div>
                  <div className="h-[350px]">
                    {filteredSnapshots.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={[...filteredSnapshots].reverse()}>
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tickFormatter={(val) => format(parseISO(val), 'MMM yy')} 
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tickFormatter={(val) => netWorthVisible ? `$${(val/1000).toFixed(0)}k` : '****'} 
                          />
                          <Tooltip 
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                            formatter={(val: number) => [
                              netWorthVisible ? `$${val.toLocaleString()}` : '****', 
                              'Amount'
                            ]}
                          />
                          <Legend verticalAlign="top" height={36}/>
                          <Line name="Net Worth" type="monotone" dataKey="net_worth" stroke="#4f46e5" strokeWidth={3} dot={{ r: 4, fill: '#4f46e5' }} activeDot={{ r: 6 }} />
                          <Line name="Assets" type="monotone" dataKey="total_assets" stroke="#10b981" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3, fill: '#10b981' }} />
                          <Line name="Liabilities" type="monotone" dataKey="total_liabilities" stroke="#f43f5e" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3, fill: '#f43f5e' }} />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <History size={48} className="mb-2 opacity-20" />
                        <p>Take your first snapshot to see trends</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Assets & Liabilities Lists */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Assets Section */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-center px-2">
                      <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        Assets
                        <span className={cn("text-lg font-medium text-emerald-600", blurClass, transitionClass)}>
                          ${totalAssets.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </h3>
                      <button 
                        onClick={() => setIsNWCategoryModalOpen(true)}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                      >
                        <Settings size={14} />
                        Manage
                      </button>
                    </div>

                    <div className="space-y-2">
                      {netWorthCategories.filter(c => c.type === 'asset').map(cat => {
                        const catAssets = assets.filter(a => a.category === cat.name);
                        const catTotal = catAssets.reduce((sum, a) => sum + a.balance, 0);
                        const isExpanded = expandedCategories[cat.name] ?? (catTotal > 0);

                        return (
                          <div key={cat.name} className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
                            <button 
                              onClick={() => toggleCategory(cat.name)}
                              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-xl">{cat.icon}</span>
                                <span className="font-bold text-gray-900">{cat.name}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className={cn("font-bold text-gray-900", blurClass, transitionClass)}>
                                  ${catTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                                <ChevronRight 
                                  size={18} 
                                  className={cn("text-gray-400 transition-transform", isExpanded && "rotate-90")} 
                                />
                              </div>
                            </button>

                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="px-4 pb-4 space-y-2">
                                    <div className="ml-4 pl-4 border-l-2 border-emerald-100 space-y-2">
                                      {catAssets.map(asset => (
                                        <div key={asset.id} className="flex items-center justify-between py-2 group">
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                              <p className="text-sm font-semibold text-gray-900 truncate">{asset.name}</p>
                                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                                <button 
                                                  onClick={() => setEditingAsset(asset)}
                                                  className="text-[10px] font-bold uppercase text-indigo-600 hover:underline"
                                                >
                                                  [edit]
                                                </button>
                                                <button 
                                                  onClick={() => deleteAsset(asset.id!)}
                                                  className="text-[10px] font-bold uppercase text-rose-600 hover:underline"
                                                >
                                                  [delete]
                                                </button>
                                              </div>
                                            </div>
                                            <p className="text-[10px] text-gray-400">Updated {format(parseISO(asset.last_updated), 'MMM dd')}</p>
                                          </div>
                                          <p className={cn("text-sm font-bold text-gray-900", blurClass, transitionClass)}>
                                            ${asset.balance.toLocaleString()}
                                          </p>
                                        </div>
                                      ))}
                                      {catAssets.length === 0 && (
                                        <p className="text-[10px] text-gray-400 italic py-2">(click to expand)</p>
                                      )}
                                      <button 
                                        onClick={() => setEditingAsset({ name: '', category: cat.name as any, balance: 0, last_updated: format(new Date(), 'yyyy-MM-dd') })}
                                        className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 py-2"
                                      >
                                        <Plus size={14} />
                                        Add Account
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Liabilities Section */}
                  <div className="space-y-4">
                    <div className="flex justify-between items-center px-2">
                      <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        📉 Liabilities
                        <span className={cn("text-lg font-medium text-rose-600", blurClass, transitionClass)}>
                          ${totalLiabilities.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </h3>
                      <button 
                        onClick={() => setIsNWCategoryModalOpen(true)}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                      >
                        <Settings size={14} />
                        Manage
                      </button>
                    </div>

                    <div className="space-y-2">
                      {netWorthCategories.filter(c => c.type === 'liability').map(cat => {
                        const catLiabilities = liabilities.filter(l => l.category === cat.name);
                        const catTotal = catLiabilities.reduce((sum, l) => sum + l.balance, 0);
                        const isExpanded = expandedCategories[cat.name] ?? (catTotal > 0);

                        return (
                          <div key={cat.name} className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden">
                            <button 
                              onClick={() => toggleCategory(cat.name)}
                              className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-xl">{cat.icon}</span>
                                <span className="font-bold text-gray-900">{cat.name}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className={cn("font-bold text-gray-900", blurClass, transitionClass)}>
                                  ${catTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </span>
                                <ChevronRight 
                                  size={18} 
                                  className={cn("text-gray-400 transition-transform", isExpanded && "rotate-90")} 
                                />
                              </div>
                            </button>

                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="px-4 pb-4 space-y-2">
                                    <div className="ml-4 pl-4 border-l-2 border-rose-100 space-y-2">
                                      {catLiabilities.map(liability => (
                                        <div key={liability.id} className="flex items-center justify-between py-2 group">
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2">
                                              <p className="text-sm font-semibold text-gray-900 truncate">{liability.name}</p>
                                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                                <button 
                                                  onClick={() => setEditingLiability(liability)}
                                                  className="text-[10px] font-bold uppercase text-indigo-600 hover:underline"
                                                >
                                                  [edit]
                                                </button>
                                                <button 
                                                  onClick={() => deleteLiability(liability.id!)}
                                                  className="text-[10px] font-bold uppercase text-rose-600 hover:underline"
                                                >
                                                  [delete]
                                                </button>
                                              </div>
                                            </div>
                                            <p className="text-[10px] text-gray-400">Updated {format(parseISO(liability.last_updated), 'MMM dd')}</p>
                                          </div>
                                          <p className={cn("text-sm font-bold text-rose-600", blurClass, transitionClass)}>
                                            ${liability.balance.toLocaleString()}
                                          </p>
                                        </div>
                                      ))}
                                      {catLiabilities.length === 0 && (
                                        <p className="text-[10px] text-gray-400 italic py-2">(click to expand)</p>
                                      )}
                                      <button 
                                        onClick={() => setEditingLiability({ name: '', category: cat.name as any, balance: 0, last_updated: format(new Date(), 'yyyy-MM-dd') })}
                                        className="flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 py-2"
                                      >
                                        <Plus size={14} />
                                        Add Account
                                      </button>
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Snapshots Sidebar */}
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-2xl border border-border shadow-sm">
                  <h3 className="text-lg font-semibold mb-6">Monthly Snapshots</h3>
                  <div className="space-y-4">
                    {snapshots.map(snapshot => (
                      <div key={snapshot.id} className="p-4 rounded-xl border border-border hover:border-indigo-200 transition-colors">
                        <div className="flex justify-between items-start mb-2">
                          <p className="text-sm font-bold text-gray-900">{format(parseISO(snapshot.date), 'MMMM yyyy')}</p>
                          <p className={cn(
                            "text-xs font-bold",
                            blurClass, transitionClass,
                            snapshot.net_worth >= 0 ? "text-emerald-600" : "text-rose-600"
                          )}>${snapshot.net_worth.toLocaleString()}</p>
                        </div>
                        <div className={cn("flex justify-between text-[10px] text-gray-500", blurClass, transitionClass)}>
                          <span>A: ${snapshot.total_assets.toLocaleString()}</span>
                          <span>L: ${snapshot.total_liabilities.toLocaleString()}</span>
                        </div>
                        {snapshot.notes && (
                          <p className="mt-2 text-xs text-gray-400 italic border-t border-gray-50 pt-2">{snapshot.notes}</p>
                        )}
                      </div>
                    ))}
                    {snapshots.length === 0 && <p className="text-center text-sm text-gray-400 py-4 italic">No snapshots yet</p>}
                  </div>
                </div>
              </div>
            </div>

            {/* Floating Action Button */}
            <button
              onClick={() => setIsSnapshotModalOpen(true)}
              className="fixed bottom-8 right-8 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 transition-all flex items-center justify-center group z-40"
              title="Take Monthly Snapshot"
            >
              <Camera size={24} className="group-hover:scale-110 transition-transform" />
            </button>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className={cn(
              "fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-2xl shadow-xl text-white font-medium flex items-center gap-2",
              toast.type === 'success' ? "bg-emerald-600" : "bg-rose-600"
            )}
          >
            {toast.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="bg-white border-t border-border py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-sm text-gray-500">SpendWise AI • Your intelligent financial companion</p>
        </div>
      </footer>

      {/* Edit/Manual Entry Modal */}
      <AnimatePresence>
        {editingTransaction && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">{editingTransaction.id ? 'Edit Transaction' : 'New Manual Entry'}</h3>
                <button onClick={() => setEditingTransaction(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <form 
                className="p-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateTransaction(editingTransaction);
                }}
              >
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Date</label>
                  <input 
                    type="date" 
                    value={editingTransaction.date}
                    onChange={(e) => setEditingTransaction({...editingTransaction, date: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Merchant / Store</label>
                  <input 
                    type="text" 
                    value={editingTransaction.store}
                    onChange={(e) => setEditingTransaction({...editingTransaction, store: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Tower 28"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Item / Description</label>
                  <input 
                    type="text" 
                    value={editingTransaction.item}
                    onChange={(e) => setEditingTransaction({...editingTransaction, item: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Monthly Rent"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Amount</label>
                    <input 
                      type="number" 
                      step="0.01"
                      value={editingTransaction.amount}
                      onChange={(e) => setEditingTransaction({...editingTransaction, amount: parseFloat(e.target.value)})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Type</label>
                    <select 
                      value={editingTransaction.type}
                      onChange={(e) => setEditingTransaction({...editingTransaction, type: e.target.value as 'income' | 'expense'})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Category</label>
                  <div className="relative">
                    <select 
                      value={editingTransaction.category}
                      onChange={(e) => setEditingTransaction({...editingTransaction, category: e.target.value})}
                      className="w-full px-4 py-2 pl-10 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none appearance-none"
                    >
                      {categories
                        .filter(cat => cat.type === 'both' || cat.type === editingTransaction.type)
                        .map(cat => (
                          <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                    </select>
                    <div 
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full"
                      style={{ backgroundColor: categoryColorMap[editingTransaction.category] || '#cbd5e1' }}
                    />
                  </div>
                </div>
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setEditingTransaction(null)}
                    className="flex-1 px-4 py-2 rounded-xl border border-border font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors"
                  >
                    {editingTransaction.id ? 'Save Changes' : 'Add Entry'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Asset Modal */}
      <AnimatePresence>
        {editingAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">{editingAsset.id ? 'Edit Asset' : 'Add Asset'}</h3>
                <button onClick={() => setEditingAsset(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <form 
                className="p-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateAsset(editingAsset);
                }}
              >
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Name</label>
                  <input 
                    type="text" 
                    value={editingAsset.name}
                    onChange={(e) => setEditingAsset({...editingAsset, name: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Savings Account"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Category</label>
                    <select 
                      value={editingAsset.category}
                      onChange={(e) => setEditingAsset({...editingAsset, category: e.target.value as any})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      {netWorthCategories.filter(c => c.type === 'asset').map(cat => (
                        <option key={cat.id} value={cat.name}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Balance</label>
                    <input 
                      type="number" 
                      step="0.01"
                      value={editingAsset.balance}
                      onChange={(e) => setEditingAsset({...editingAsset, balance: parseFloat(e.target.value)})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Last Updated</label>
                  <input 
                    type="date" 
                    value={editingAsset.last_updated}
                    onChange={(e) => setEditingAsset({...editingAsset, last_updated: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div className="pt-4 flex gap-3">
                  {editingAsset.id && (
                    <button 
                      type="button"
                      onClick={() => deleteAsset(editingAsset.id!)}
                      className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 font-medium hover:bg-rose-50 transition-colors"
                    >
                      Delete
                    </button>
                  )}
                  <button 
                    type="button"
                    onClick={() => setEditingAsset(null)}
                    className="flex-1 px-4 py-2 rounded-xl border border-border font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors"
                  >
                    Save
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Liability Modal */}
      <AnimatePresence>
        {editingLiability && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">{editingLiability.id ? 'Edit Liability' : 'Add Liability'}</h3>
                <button onClick={() => setEditingLiability(null)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <form 
                className="p-6 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateLiability(editingLiability);
                }}
              >
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Name</label>
                  <input 
                    type="text" 
                    value={editingLiability.name}
                    onChange={(e) => setEditingLiability({...editingLiability, name: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="e.g. Credit Card"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Category</label>
                    <select 
                      value={editingLiability.category}
                      onChange={(e) => setEditingLiability({...editingLiability, category: e.target.value as any})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      {netWorthCategories.filter(c => c.type === 'liability').map(cat => (
                        <option key={cat.id} value={cat.name}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Balance</label>
                    <input 
                      type="number" 
                      step="0.01"
                      value={editingLiability.balance}
                      onChange={(e) => setEditingLiability({...editingLiability, balance: parseFloat(e.target.value)})}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Last Updated</label>
                  <input 
                    type="date" 
                    value={editingLiability.last_updated}
                    onChange={(e) => setEditingLiability({...editingLiability, last_updated: e.target.value})}
                    className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                    required
                  />
                </div>
                <div className="pt-4 flex gap-3">
                  {editingLiability.id && (
                    <button 
                      type="button"
                      onClick={() => deleteLiability(editingLiability.id!)}
                      className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 font-medium hover:bg-rose-50 transition-colors"
                    >
                      Delete
                    </button>
                  )}
                  <button 
                    type="button"
                    onClick={() => setEditingLiability(null)}
                    className="flex-1 px-4 py-2 rounded-xl border border-border font-medium hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors"
                  >
                    Save
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Snapshot Modal */}
      <AnimatePresence>
        {isSnapshotModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">Monthly Snapshot</h3>
                <button onClick={() => setIsSnapshotModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div className="bg-indigo-50 rounded-xl p-4">
                  <p className="text-xs text-indigo-600 font-bold uppercase mb-2">Calculated Net Worth</p>
                  <p className={cn("text-3xl font-bold text-indigo-900", blurClass, transitionClass)}>
                    ${netWorth.toLocaleString()}
                  </p>
                  <div className={cn("flex justify-between mt-2 text-xs text-indigo-700", blurClass, transitionClass)}>
                    <span>Assets: ${totalAssets.toLocaleString()}</span>
                    <span>Liabilities: ${totalLiabilities.toLocaleString()}</span>
                  </div>
                </div>
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    createSnapshot(formData.get('notes') as string, formData.get('date') as string);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Snapshot Date</label>
                    <input 
                      type="date" 
                      name="date"
                      defaultValue={format(new Date(), 'yyyy-MM-dd')}
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Notes (Optional)</label>
                    <textarea 
                      name="notes"
                      className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                      placeholder="Add any notes about this month's financial standing..."
                    />
                  </div>
                  <div className="pt-2 flex gap-3">
                    <button 
                      type="button"
                      onClick={() => setIsSnapshotModalOpen(false)}
                      className="flex-1 px-4 py-2 rounded-xl border border-border font-medium hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      className="flex-1 px-4 py-2 rounded-xl bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors"
                    >
                      Confirm Snapshot
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Category Management Modal */}
      <AnimatePresence>
        {isCategoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">Manage Categories</h3>
                <button onClick={() => setIsCategoryModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto flex-1 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {categories.map((cat) => (
                    <div key={cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-gray-50 group">
                      <div 
                        className="w-6 h-6 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{cat.name}</p>
                        <p className="text-xs text-gray-500 capitalize">{cat.type}</p>
                      </div>
                      <button 
                        onClick={() => cat.id && handleDeleteCategory(cat.id)}
                        className="text-gray-400 hover:text-rose-600 transition-colors p-1 opacity-0 group-hover:opacity-100"
                        title="Delete Category"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="border-t border-border pt-6">
                  <h4 className="text-sm font-bold text-gray-900 mb-4">Add New Category</h4>
                  <form 
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const name = formData.get('name') as string;
                      const color = formData.get('color') as string;
                      const type = formData.get('type') as 'income' | 'expense' | 'both';
                      handleCreateCategory(name, color, type);
                      e.currentTarget.reset();
                    }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Name</label>
                        <input 
                          name="name"
                          type="text" 
                          className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder="Category Name"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Type</label>
                        <select 
                          name="type"
                          className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                          defaultValue="expense"
                        >
                          <option value="expense">Expense</option>
                          <option value="income">Income</option>
                          <option value="both">Both</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Color</label>
                      <div className="flex flex-wrap gap-2">
                        {DEFAULT_COLORS.map((color) => (
                          <label key={color} className="relative cursor-pointer">
                            <input 
                              type="radio" 
                              name="color" 
                              value={color} 
                              className="peer sr-only" 
                              defaultChecked={color === DEFAULT_COLORS[0]}
                            />
                            <div 
                              className="w-8 h-8 rounded-full border-2 border-transparent peer-checked:border-indigo-600 transition-all"
                              style={{ backgroundColor: color }}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all shadow-sm flex items-center justify-center gap-2"
                    >
                      <Plus size={18} />
                      Add Category
                    </button>
                  </form>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Net Worth Category Management Modal */}
      <AnimatePresence>
        {isNWCategoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-border flex justify-between items-center">
                <h3 className="text-lg font-bold">Manage Net Worth Categories</h3>
                <button onClick={() => setIsNWCategoryModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto flex-1 space-y-8">
                {/* Assets Categories */}
                <div>
                  <h4 className="text-sm font-bold text-emerald-600 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <TrendingUpIcon size={16} />
                    Asset Categories
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {netWorthCategories.filter(c => c.type === 'asset').map((cat) => (
                      <div key={cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-gray-50 group">
                        <span className="text-xl">{cat.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{cat.name}</p>
                        </div>
                        <button 
                          onClick={() => cat.id && handleDeleteNWCategory(cat.id)}
                          className="text-gray-400 hover:text-rose-600 transition-colors p-1 opacity-0 group-hover:opacity-100"
                          title="Delete Category"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Liabilities Categories */}
                <div>
                  <h4 className="text-sm font-bold text-rose-600 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <TrendingDownIcon size={16} />
                    Liability Categories
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {netWorthCategories.filter(c => c.type === 'liability').map((cat) => (
                      <div key={cat.id} className="flex items-center gap-3 p-3 rounded-xl border border-border bg-gray-50 group">
                        <span className="text-xl">{cat.icon}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900 truncate">{cat.name}</p>
                        </div>
                        <button 
                          onClick={() => cat.id && handleDeleteNWCategory(cat.id)}
                          className="text-gray-400 hover:text-rose-600 transition-colors p-1 opacity-0 group-hover:opacity-100"
                          title="Delete Category"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border pt-6">
                  <h4 className="text-sm font-bold text-gray-900 mb-4">Add New Category</h4>
                  <form 
                    className="space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const name = formData.get('name') as string;
                      const icon = formData.get('icon') as string;
                      const type = formData.get('type') as 'asset' | 'liability';
                      handleCreateNWCategory(name, icon, type);
                      e.currentTarget.reset();
                    }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Icon</label>
                        <input 
                          name="icon"
                          type="text" 
                          className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none text-center text-xl"
                          placeholder="💰"
                          required
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Name</label>
                        <input 
                          name="name"
                          type="text" 
                          className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder="e.g. Crypto"
                          required
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Type</label>
                        <select 
                          name="type"
                          className="w-full px-4 py-2 rounded-xl border border-border focus:ring-2 focus:ring-indigo-500 outline-none"
                          defaultValue="asset"
                        >
                          <option value="asset">Asset</option>
                          <option value="liability">Liability</option>
                        </select>
                      </div>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all shadow-sm flex items-center justify-center gap-2"
                    >
                      <Plus size={16} />
                      Add Net Worth Category
                    </button>
                  </form>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
