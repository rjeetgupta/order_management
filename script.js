/*
   UTILITY: Custom debounce
   Returns a fn that delays execution by `delayMs` after last call.
*/
function debounce(callbackFn, delayMs) {
  let timeoutId = null;

  return function debouncedFn(...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      callbackFn.apply(this, args);
    }, delayMs);
  };
}

/*
   UTILITY: Custom Promise.all implementation (no native Promise.all)
   Resolves when ALL promises resolve, rejects on first rejection.
*/
function customPromiseAll(promisesArray) {
  return new Promise((resolveAll, rejectAll) => {
    if (!Array.isArray(promisesArray)) {
      return rejectAll(new TypeError('customPromiseAll expects an array'));
    }

    if (promisesArray.length === 0) {
      return resolveAll([]);
    }

    const resolvedResults = new Array(promisesArray.length);
    let settledCount = 0;

    promisesArray.forEach((promiseItem, index) => {
      Promise.resolve(promiseItem)
        .then((resolvedValue) => {
          resolvedResults[index] = resolvedValue;
          settledCount += 1;

          if (settledCount === promisesArray.length) {
            resolveAll(resolvedResults);
          }
        })
        .catch((rejectionReason) => {
          rejectAll(rejectionReason);
        });
    });
  });
}

/*
   ID GENERATOR
*/
const generateOrderId = (() => {
  let counter = 1000;
  return () => `ORD-${++counter}`;
})();

/*
   ORDER STATUS ENUM
   */
const ORDER_STATUS = Object.freeze({
  PENDING:    'pending',
  PROCESSING: 'processing',
  SHIPPED:    'shipped',
  DELIVERED:  'delivered',
  CANCELLED:  'cancelled',
});

/*
   ORDER STORE (in-memory state manager)
*/
const OrderStore = (() => {
  let ordersMap = new Map(); // Map<orderId, orderObject>

  const createOrder = ({ customerName, amount, status, createdDate }) => {
    const newOrderId = generateOrderId();
    const orderObject = {
      id:           newOrderId,
      customerName: customerName.trim(),
      amount:       parseFloat(amount),
      status:       status || ORDER_STATUS.PENDING,
      createdDate:  createdDate || new Date().toISOString().split('T')[0],
    };
    ordersMap.set(newOrderId, orderObject);
    return orderObject;
  };

  const updateOrder = (orderId, updatedFields) => {
    const existingOrder = ordersMap.get(orderId);
    if (!existingOrder) throw new Error(`Order ${orderId} not found`);

    const updatedOrder = {
      ...existingOrder,
      ...updatedFields,
      id: orderId, // immutable ID
    };
    ordersMap.set(orderId, updatedOrder);
    return updatedOrder;
  };

  const deleteOrder = (orderId) => {
    if (!ordersMap.has(orderId)) throw new Error(`Order ${orderId} not found`);
    ordersMap.delete(orderId);
    return orderId;
  };

  const getOrderById = (orderId) => ordersMap.get(orderId) ?? null;

  const getAllOrders = () => Array.from(ordersMap.values());

  const filterByStatus = (statusValue) => {
    if (statusValue === 'all') return getAllOrders();
    return getAllOrders().filter((order) => order.status === statusValue);
  };

  const sortByDate = (ordersArray, direction = 'asc') => {
    return [...ordersArray].sort((orderA, orderB) => {
      const dateA = new Date(orderA.createdDate);
      const dateB = new Date(orderB.createdDate);
      return direction === 'asc' ? dateA - dateB : dateB - dateA;
    });
  };

  const searchOrders = (ordersArray, queryText) => {
    const normalizedQuery = queryText.toLowerCase().trim();
    if (!normalizedQuery) return ordersArray;
    return ordersArray.filter(
      (order) =>
        order.customerName.toLowerCase().includes(normalizedQuery) ||
        order.id.toLowerCase().includes(normalizedQuery)
    );
  };

  const getTotalRevenue = () =>
    getAllOrders().reduce((sum, order) => sum + order.amount, 0);

  const getCountByStatus = (statusValue) =>
    getAllOrders().filter((order) => order.status === statusValue).length;

  return {
    createOrder,
    updateOrder,
    deleteOrder,
    getOrderById,
    getAllOrders,
    filterByStatus,
    sortByDate,
    searchOrders,
    getTotalRevenue,
    getCountByStatus,
  };
})();

/*
   FORM VALIDATORS
*/
const Validators = {
  isValidCustomerName: (name) => typeof name === 'string' && name.trim().length >= 2,
  isValidAmount:       (amt)  => !isNaN(amt) && parseFloat(amt) > 0,
  isValidDate:         (date) => date && !isNaN(new Date(date).getTime()),
};

/*
   UI STATE
*/
const uiState = {
  activeFilter:  'all',
  sortDirection: null, // null | 'asc' | 'desc'
  searchQuery:   '',
  editingOrderId: null,
  pendingDeleteId: null,
};

/*
   TOAST NOTIFICATIONS
*/
function showToast(message, type = 'success', durationMs = 3000) {
  const toastContainer = document.getElementById('toastContainer');
  const toastEl = document.createElement('div');
  toastEl.className = `toast ${type}`;

  const iconMap = { success: '✓', error: '✕', info: 'i' };
  toastEl.innerHTML = `
    <span style="font-size:1rem;">${iconMap[type] ?? 'i'}</span>
    <span>${message}</span>
  `;

  toastContainer.appendChild(toastEl);

  setTimeout(() => {
    toastEl.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toastEl.remove(), 300);
  }, durationMs);
}

/*
   RENDER ENGINE
*/
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDisplayDate(dateString) {
  const dateObj = new Date(dateString + 'T00:00:00');
  return dateObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function buildStatusBadge(statusValue) {
  return `
    <span class="status-badge status-${statusValue}">
      <span class="status-dot"></span>
      ${statusValue}
    </span>
  `;
}

function buildOrderRowHTML(orderObject) {
  const isEditing = uiState.editingOrderId === orderObject.id;

  const statusCell = isEditing
    ? `<select class="inline-select" onchange="quickStatusChange('${orderObject.id}', this.value)">
         ${Object.values(ORDER_STATUS).map((s) =>
           `<option value="${s}" ${s === orderObject.status ? 'selected' : ''}>${s}</option>`
         ).join('')}
       </select>`
    : buildStatusBadge(orderObject.status);

  return `
    <div class="order-row ${isEditing ? 'editing' : ''}" id="row-${orderObject.id}">
      <div class="order-id">${orderObject.id}</div>
      <div class="order-customer" title="${orderObject.customerName}">${orderObject.customerName}</div>
      <div class="order-amount">${formatCurrency(orderObject.amount)}</div>
      <div>${statusCell}</div>
      <div class="order-date">${formatDisplayDate(orderObject.createdDate)}</div>
      <div class="row-actions">
        <button class="action-btn" onclick="startEditOrder('${orderObject.id}')" title="Edit">✎</button>
        <button class="action-btn delete" onclick="openDeleteModal('${orderObject.id}')" title="Delete">✕</button>
      </div>
    </div>
  `;
}

function getFilteredSortedOrders() {
  let workingOrders = OrderStore.filterByStatus(uiState.activeFilter);

  if (uiState.searchQuery) {
    workingOrders = OrderStore.searchOrders(workingOrders, uiState.searchQuery);
  }

  if (uiState.sortDirection) {
    workingOrders = OrderStore.sortByDate(workingOrders, uiState.sortDirection);
  }

  return workingOrders;
}

function renderOrders() {
  const ordersBodyEl = document.getElementById('ordersBody');
  const ordersCountEl = document.getElementById('ordersCount');
  const visibleOrders = getFilteredSortedOrders();

  if (visibleOrders.length === 0) {
    ordersBodyEl.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📦</div>
        <div class="empty-text">No orders found</div>
        <div style="font-size:0.75rem; color:var(--muted)">Try adjusting your filter or add a new order</div>
      </div>
    `;
  } else {
    ordersBodyEl.innerHTML = visibleOrders.map(buildOrderRowHTML).join('');
  }

  const totalVisible = visibleOrders.length;
  ordersCountEl.textContent = `${totalVisible} order${totalVisible !== 1 ? 's' : ''}`;

  renderStats();
}

function renderStats() {
  const allOrders = OrderStore.getAllOrders();
  document.getElementById('statTotal').textContent     = allOrders.length;
  document.getElementById('statRevenue').textContent   = formatCurrency(OrderStore.getTotalRevenue());
  document.getElementById('statDelivered').textContent = OrderStore.getCountByStatus(ORDER_STATUS.DELIVERED);
  document.getElementById('statActive').textContent    = 
    OrderStore.getCountByStatus(ORDER_STATUS.PENDING) +
    OrderStore.getCountByStatus(ORDER_STATUS.PROCESSING);
}

/*
   FORM HANDLING
   */
function validateForm() {
  const customerNameVal = document.getElementById('inputCustomerName').value;
  const amountVal       = document.getElementById('inputAmount').value;
  const dateVal         = document.getElementById('inputDate').value;

  let isFormValid = true;

  const toggleFieldError = (inputId, errorId, hasError) => {
    document.getElementById(inputId).classList.toggle('error', hasError);
    document.getElementById(errorId).classList.toggle('visible', hasError);
    if (hasError) isFormValid = false;
  };

  toggleFieldError('inputCustomerName', 'errCustomerName', !Validators.isValidCustomerName(customerNameVal));
  toggleFieldError('inputAmount',       'errAmount',       !Validators.isValidAmount(amountVal));
  toggleFieldError('inputDate',         'errDate',         !Validators.isValidDate(dateVal));

  return isFormValid;
}

function getFormValues() {
  return {
    customerName: document.getElementById('inputCustomerName').value,
    amount:       document.getElementById('inputAmount').value,
    status:       document.getElementById('inputStatus').value,
    createdDate:  document.getElementById('inputDate').value,
  };
}

function resetForm() {
  document.getElementById('inputCustomerName').value = '';
  document.getElementById('inputAmount').value = '';
  document.getElementById('inputStatus').value = ORDER_STATUS.PENDING;
  document.getElementById('inputDate').value = new Date().toISOString().split('T')[0];
  ['inputCustomerName', 'inputAmount', 'inputDate'].forEach((id) =>
    document.getElementById(id).classList.remove('error')
  );
  ['errCustomerName', 'errAmount', 'errDate'].forEach((id) =>
    document.getElementById(id).classList.remove('visible')
  );
}

function setFormToEditMode(orderObject) {
  document.getElementById('inputCustomerName').value = orderObject.customerName;
  document.getElementById('inputAmount').value       = orderObject.amount;
  document.getElementById('inputStatus').value       = orderObject.status;
  document.getElementById('inputDate').value         = orderObject.createdDate;

  document.getElementById('formTitleEl').innerHTML   = `Edit Order <span id="formModeTag">EDIT</span>`;
  document.getElementById('btnSubmit').textContent   = '✎ Update Order';
  document.getElementById('btnCancel').style.display = 'block';

  document.querySelector('.sidebar').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setFormToAddMode() {
  document.getElementById('formTitleEl').innerHTML   = `Add Order <span id="formModeTag">NEW</span>`;
  document.getElementById('btnSubmit').innerHTML     = `
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M6 1v10M1 6h10"/></svg>
    Add Order
  `;
  document.getElementById('btnCancel').style.display = 'none';
}

function handleFormSubmit() {
  if (!validateForm()) return;

  const formValues = getFormValues();

  if (uiState.editingOrderId) {
    // Update mode
    try {
      OrderStore.updateOrder(uiState.editingOrderId, formValues);
      showToast(`Order ${uiState.editingOrderId} updated`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
      return;
    }
    uiState.editingOrderId = null;
    setFormToAddMode();
  } else {
    // Create mode
    const newOrder = OrderStore.createOrder(formValues);
    showToast(`${newOrder.id} created for ${newOrder.customerName}`, 'success');
  }

  resetForm();
  renderOrders();
}

function startEditOrder(orderId) {
  const orderToEdit = OrderStore.getOrderById(orderId);
  if (!orderToEdit) return;

  uiState.editingOrderId = orderId;
  setFormToEditMode(orderToEdit);
  renderOrders(); // highlight editing row
}

function cancelEdit() {
  uiState.editingOrderId = null;
  setFormToAddMode();
  resetForm();
  renderOrders();
}

function quickStatusChange(orderId, newStatusValue) {
  try {
    OrderStore.updateOrder(orderId, { status: newStatusValue });
    showToast(`Status updated to ${newStatusValue}`, 'info');
    renderOrders();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/*
   DELETE FLOW
*/
function openDeleteModal(orderId) {
  const orderToDelete = OrderStore.getOrderById(orderId);
  if (!orderToDelete) return;

  uiState.pendingDeleteId = orderId;
  document.getElementById('deleteModalDesc').textContent =
    `Delete ${orderId} for ${orderToDelete.customerName} (${formatCurrency(orderToDelete.amount)})? This cannot be undone.`;

  document.getElementById('deleteModal').classList.add('open');

  document.getElementById('confirmDeleteBtn').onclick = () => confirmDelete();
}

function confirmDelete() {
  if (!uiState.pendingDeleteId) return;

  const rowEl = document.getElementById(`row-${uiState.pendingDeleteId}`);
  if (rowEl) {
    rowEl.classList.add('deleting');
    setTimeout(() => executeDelete(), 280);
  } else {
    executeDelete();
  }

  closeDeleteModal();
}

function executeDelete() {
  try {
    OrderStore.deleteOrder(uiState.pendingDeleteId);
    showToast(`Order ${uiState.pendingDeleteId} deleted`, 'error');
    if (uiState.editingOrderId === uiState.pendingDeleteId) {
      uiState.editingOrderId = null;
      setFormToAddMode();
      resetForm();
    }
  } catch (err) {
    showToast(err.message, 'error');
  }

  uiState.pendingDeleteId = null;
  renderOrders();
}

function closeDeleteModal() {
  document.getElementById('deleteModal').classList.remove('open');
}

document.getElementById('deleteModal').addEventListener('click', (e) => {
  if (e.target === document.getElementById('deleteModal')) closeDeleteModal();
});

/*
   SEARCH (debounced)
*/
const performDebouncedSearch = debounce((queryText) => {
  uiState.searchQuery = queryText;
  renderOrders();
}, 300);

function handleSearchInput(queryText) {
  performDebouncedSearch(queryText);
}

/*
   FILTER & SORT
*/
function handleFilterChange(selectedStatus) {
  uiState.activeFilter = selectedStatus;
  renderOrders();
}

function toggleSort() {
  const sortBtnEl  = document.getElementById('sortBtn');
  const sortIconEl = document.getElementById('sortIcon');

  if (uiState.sortDirection === null)   { uiState.sortDirection = 'asc';  }
  else if (uiState.sortDirection === 'asc')  { uiState.sortDirection = 'desc'; }
  else { uiState.sortDirection = null; }

  const directionLabels = { asc: '↑ Oldest First', desc: '↓ Newest First', null_: 'Sort by Date' };

  if (uiState.sortDirection) {
    sortBtnEl.classList.add('active');
    sortIconEl.textContent = uiState.sortDirection === 'asc' ? '↑' : '↓';
    sortBtnEl.querySelector('span').textContent = uiState.sortDirection === 'asc' ? 'Oldest First' : 'Newest First';
  } else {
    sortBtnEl.classList.remove('active');
    sortIconEl.textContent = '↕';
    sortBtnEl.querySelector('span').textContent = 'Sort by Date';
  }

  renderOrders();
}

/*
   BATCH DEMO — uses customPromiseAll()
   Simulates async batch order status updates
*/
async function handleBatchDemo() {
  const allOrders = OrderStore.getAllOrders();
  if (allOrders.length === 0) {
    showToast('Add some orders first to use batch ops!', 'info');
    return;
  }

  showToast('Running customPromiseAll() batch simulation…', 'info');

  // Simulate async "API calls" for each order
  const asyncOrderTasks = allOrders.map((order, idx) =>
    new Promise((resolve) =>
      setTimeout(() => {
        resolve({ orderId: order.id, processedAt: new Date().toISOString() });
      }, 100 * (idx + 1))
    )
  );

  try {
    const batchResults = await customPromiseAll(asyncOrderTasks);
    showToast(`customPromiseAll resolved ${batchResults.length} tasks ✓`, 'success', 4000);
    console.log('[OMS] customPromiseAll batch results:', batchResults);
  } catch (batchError) {
    showToast(`Batch failed: ${batchError.message}`, 'error');
  }
}

/* 
   SEED DATA (realistic sample orders)
*/
function seedSampleOrders() {
  const sampleOrders = [
    { customerName: 'Rohan Mehta',      amount: 1299.00, status: ORDER_STATUS.DELIVERED,  createdDate: '2024-12-01' },
    { customerName: 'Priya Sharma',     amount: 459.50,  status: ORDER_STATUS.SHIPPED,    createdDate: '2024-12-10' },
    { customerName: 'Arjun Nair',       amount: 799.99,  status: ORDER_STATUS.PROCESSING, createdDate: '2024-12-15' },
    { customerName: 'Sneha Kulkarni',   amount: 220.00,  status: ORDER_STATUS.PENDING,    createdDate: '2024-12-18' },
    { customerName: 'Kiran Reddy',      amount: 3499.00, status: ORDER_STATUS.DELIVERED,  createdDate: '2024-11-20' },
    { customerName: 'Ananya Iyer',      amount: 149.99,  status: ORDER_STATUS.CANCELLED,  createdDate: '2024-12-05' },
    { customerName: 'Vikram Joshi',     amount: 980.00,  status: ORDER_STATUS.PROCESSING, createdDate: '2024-12-20' },
  ];

  sampleOrders.forEach((orderData) => OrderStore.createOrder(orderData));
}

/*
   INIT
 */
function init() {
  // Set today's date as default
  document.getElementById('inputDate').value = new Date().toISOString().split('T')[0];

  // Seed demo data
  seedSampleOrders();

  // Initial render
  renderOrders();
}

init();