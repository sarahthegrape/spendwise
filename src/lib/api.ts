import { supabase } from './supabase';

// Transactions
export const getTransactions = async () => {
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .order('date', { ascending: false });
  
  if (error) throw error;
  return data;
};

export const createTransaction = async (transaction: any) => {
  const { data, error } = await supabase
    .from('transactions')
    .insert(transaction)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const updateTransaction = async (id: number, transaction: any) => {
  const { data, error } = await supabase
    .from('transactions')
    .update(transaction)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteTransaction = async (id: number) => {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

// Categories
export const getCategories = async () => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name');
  
  if (error) throw error;
  return data;
};

export const createCategory = async (category: any) => {
  const { data, error } = await supabase
    .from('categories')
    .insert(category)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const updateCategory = async (id: number, category: any) => {
  const { data, error } = await supabase
    .from('categories')
    .update(category)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteCategory = async (id: number) => {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

// Assets
export const getAssets = async () => {
  const { data, error } = await supabase
    .from('assets')
    .select('*')
    .order('name');
  
  if (error) throw error;
  return data;
};

export const createAsset = async (asset: any) => {
  const { data, error } = await supabase
    .from('assets')
    .insert(asset)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const updateAsset = async (id: number, asset: any) => {
  const { data, error } = await supabase
    .from('assets')
    .update(asset)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteAsset = async (id: number) => {
  const { error } = await supabase
    .from('assets')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

// Liabilities
export const getLiabilities = async () => {
  const { data, error } = await supabase
    .from('liabilities')
    .select('*')
    .order('name');
  
  if (error) throw error;
  return data;
};

export const createLiability = async (liability: any) => {
  const { data, error } = await supabase
    .from('liabilities')
    .insert(liability)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const updateLiability = async (id: number, liability: any) => {
  const { data, error } = await supabase
    .from('liabilities')
    .update(liability)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteLiability = async (id: number) => {
  const { error } = await supabase
    .from('liabilities')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};

// Snapshots
export const getSnapshots = async () => {
  const { data, error } = await supabase
    .from('net_worth_snapshots')
    .select('*')
    .order('date', { ascending: false });
  
  if (error) throw error;
  return data;
};

export const createSnapshot = async (snapshot: any) => {
  const { data, error } = await supabase
    .from('net_worth_snapshots')
    .insert(snapshot)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

// Net Worth Categories
export const getNetWorthCategories = async () => {
  const { data, error } = await supabase
    .from('net_worth_categories')
    .select('*')
    .order('name');
  
  if (error) throw error;
  return data;
};

export const createNetWorthCategory = async (category: any) => {
  const { data, error } = await supabase
    .from('net_worth_categories')
    .insert(category)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const updateNetWorthCategory = async (id: number, category: any) => {
  const { data, error } = await supabase
    .from('net_worth_categories')
    .update(category)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

export const deleteNetWorthCategory = async (id: number) => {
  const { error } = await supabase
    .from('net_worth_categories')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
};