import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookingsAPI, paymentAPI, receiptAPI } from '../../services/api';
import { usePermissions } from '../../utils/auth';

const WORK_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'review', label: 'Review' },
  { value: 'active', label: 'Active (Partner Assigned)' },
  { value: 'on_going', label: 'On Going (Work Started)' },
  { value: 'payment_pending', label: 'Payment Pending' },
  { value: 'close', label: 'Closed (Completed)' },
  { value: 'cancel', label: 'Cancelled' },
];

const CUSTOMER_PAYMENT_OPTIONS = [
  { value: 'not_received', label: 'Not Received' },
  { value: 'received', label: 'Received' },
];

const PARTNER_PAYMENT_OPTIONS = [
  { value: 'not_transfer', label: 'Not Transferred' },
  { value: 'transfer', label: 'Transferred' },
];

const BookingModal = ({
  show,
  handleClose,
  bookingData,
  initialTab = 'details',
  onBookingUpdated,
}) => {
  const navigate = useNavigate();
  const { can } = usePermissions();

  const [activeTab, setActiveTab] = useState(initialTab || 'details');
  const [detailData, setDetailData] = useState(bookingData || null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Status form state
  const [workStatus, setWorkStatus] = useState('pending');
  const [customerPayment, setCustomerPayment] = useState('not_received');
  const [partnerPayment, setPartnerPayment] = useState('not_transfer');
  const [cancellationReason, setCancellationReason] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);

  // Reassign state
  const [eligibleInfo, setEligibleInfo] = useState(null);
  const [eligibleLoading, setEligibleLoading] = useState(false);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignSaving, setReassignSaving] = useState(false);

  // Refund state
  const [refunding, setRefunding] = useState(false);
  const [showRefundConfirm, setShowRefundConfirm] = useState(false);
  const [refundReason, setRefundReason] = useState('');

  // Bill Receipt & Email state
  const [showReceiptPreview, setShowReceiptPreview] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [receiptHtml, setReceiptHtml] = useState('');
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [emailConfig, setEmailConfig] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  // Feedback alerts
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const syncFormWithBooking = (b) => {
    if (!b) return;
    setWorkStatus(b.workStatus || 'pending');
    setCustomerPayment(b.customerPayment || 'not_received');
    setPartnerPayment(
      b.partnerPayment === 'transferred' ? 'transfer' : b.partnerPayment || 'not_transfer'
    );
    setCancellationReason(b.cancellationReason || '');
  };

  const fetchBookingDetail = async (id) => {
    if (!id) return;
    setDetailLoading(true);
    try {
      const data = await bookingsAPI.getById(id);
      if (data) {
        setDetailData(data);
        syncFormWithBooking(data);
      }
    } catch (err) {
      console.error('Failed to fetch booking details:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const fetchEligiblePartners = async (id) => {
    if (!id) return;
    setEligibleLoading(true);
    try {
      const data = await bookingsAPI.getEligiblePartners(id);
      setEligibleInfo(data);
      const list = data?.partners || data?.eligiblePartners || [];
      const firstOtherPartner = list.find(
        (p) => !(p.isCurrentPartner || p.isCurrentlyAssigned)
      );
      setSelectedPartnerId(firstOtherPartner ? String(firstOtherPartner.partnerId) : '');
    } catch (err) {
      console.error('Failed to fetch eligible partners:', err);
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message ||
          err.message ||
          'Failed to load eligible partners for this pincode.',
      });
    } finally {
      setEligibleLoading(false);
    }
  };

  useEffect(() => {
    if (show && bookingData) {
      const startInReceipt = initialTab === 'receipt';
      setActiveTab(startInReceipt ? 'details' : initialTab || 'details');
      setDetailData(bookingData);
      syncFormWithBooking(bookingData);
      setFeedback({ type: '', message: '' });
      setReassignReason('');
      fetchBookingDetail(bookingData.id);
      fetchEligiblePartners(bookingData.id);
      setRecipientEmail(bookingData.clientEmail || '');
      setReceiptHtml('');
      setShowReceiptPreview(startInReceipt);
      setShowSharePanel(startInReceipt);
      if (startInReceipt) {
        loadReceiptPreview(bookingData.id);
      }
    }
  }, [show, bookingData?.id, initialTab]);

  const loadReceiptPreview = async (id) => {
    if (!id) return;
    setReceiptLoading(true);
    try {
      const [recRes, cfgRes] = await Promise.all([
        receiptAPI.getReceipt(id),
        receiptAPI.getEmailConfig().catch(() => null),
      ]);
      if (recRes?.html) {
        setReceiptHtml(recRes.html);
      }
      if (recRes?.receipt?.customer?.email && !recipientEmail) {
        setRecipientEmail(recRes.receipt.customer.email);
      }
      if (cfgRes) {
        setEmailConfig(cfgRes);
      }
    } catch (err) {
      console.error('Failed to load bill receipt:', err);
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleToggleMailFlag = async (payload) => {
    try {
      const updated = await receiptAPI.toggleEmailConfig(payload);
      setEmailConfig(updated);
      setFeedback({
        type: 'info',
        message: `Mail Service is now ${updated.isEnabled ? 'ON' : 'OFF'} (Provider: ${updated.provider})`,
      });
    } catch (err) {
      setFeedback({
        type: 'danger',
        message: err.response?.data?.message || err.message || 'Failed to update mail setting',
      });
    }
  };

  const handleSendReceiptEmail = async () => {
    if (!currentBooking?.id) return;
    setSendingEmail(true);
    setFeedback({ type: '', message: '' });
    try {
      const res = await receiptAPI.sendReceiptEmail(currentBooking.id, recipientEmail.trim());
      setFeedback({
        type: 'success',
        message: res?.message || 'Bill receipt emailed to customer successfully!',
      });
    } catch (err) {
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message ||
          err.message ||
          'Failed to send receipt email. Check SES/SMTP settings.',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleShareViaWhatsApp = () => {
    const downloadUrl = receiptAPI.getDownloadUrl(currentBooking.id);
    const phoneDigits = String(currentBooking.clientPhone || '').replace(/\D/g, '');
    const waPhone =
      phoneDigits.length === 10
        ? `91${phoneDigits}`
        : phoneDigits.length > 10
          ? phoneDigits
          : '';
    const shareText = [
      `*OKJI Home Services — Official Bill Receipt*`,
      `Order ID: *${currentBooking.bookingOrderId || `#${currentBooking.id}`}*`,
      `Service: *${currentBooking.serviceName || 'Home Service'}*`,
      `Total Amount: *${formatCurrency(currentBooking.total)}*`,
      `Status: *${currentBooking.customerPayment === 'received' ? 'PAID' : 'PENDING'}*`,
      ``,
      `Download PDF Receipt:`,
      downloadUrl,
    ].join('\n');

    const waUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(shareText)}`
      : `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyReceiptLink = async () => {
    const previewUrl = receiptAPI.getPreviewUrl(currentBooking.id);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `OKJI Receipt — ${currentBooking.bookingOrderId || currentBooking.id}`,
          text: `OKJI Bill Receipt for Order ${currentBooking.bookingOrderId || currentBooking.id} (${formatCurrency(currentBooking.total)})`,
          url: previewUrl,
        });
        return;
      }
    } catch {
      // Fall back to clipboard copy
    }
    navigator.clipboard.writeText(previewUrl);
    setFeedback({
      type: 'info',
      message: 'Bill Receipt link copied to clipboard!',
    });
  };

  if (!show) return null;

  const currentBooking = detailData || bookingData || {};

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return String(dateString);
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return String(dateString);
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    const [hours, minutes] = String(timeString).split(':');
    const hour = parseInt(hours, 10);
    if (Number.isNaN(hour)) return timeString;
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const formattedHour = hour % 12 || 12;
    return `${formattedHour}:${minutes} ${ampm}`;
  };

  const formatCurrency = (amount) => {
    return `₹${parseFloat(amount || 0).toFixed(2)}`;
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      active: { class: 'bg-success', label: 'Active' },
      on_going: { class: 'bg-primary', label: 'On Going' },
      pending: { class: 'bg-warning text-dark', label: 'Pending' },
      review: { class: 'bg-warning text-dark', label: 'Review' },
      cancel: { class: 'bg-danger', label: 'Cancelled' },
      payment_pending: { class: 'bg-info text-dark', label: 'Payment Pending' },
      completed: { class: 'bg-primary', label: 'Completed' },
      close: { class: 'bg-secondary', label: 'Closed' },
    };
    const statusInfo = statusMap[status] || { class: 'bg-secondary', label: status || 'N/A' };
    return <span className={`badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const getLeadStatusBadge = (status) => {
    const map = {
      pending: { class: 'bg-info text-dark', label: 'Broadcasted (Pending)' },
      assigned: { class: 'bg-success', label: 'Accepted / Assigned' },
      reassigned: { class: 'bg-warning text-dark', label: 'Re-assigned' },
      completed: { class: 'bg-primary', label: 'Completed' },
      cancelled: { class: 'bg-danger', label: 'Cancelled' },
      rejected: { class: 'bg-danger-subtle text-danger border border-danger', label: 'Declined' },
      expired: { class: 'bg-secondary', label: 'Expired (Taken)' },
    };
    const info = map[status] || { class: 'bg-secondary', label: status || 'N/A' };
    return <span className={`badge ${info.class}`}>{info.label}</span>;
  };

  const getPaymentBadge = (status) => {
    const statusMap = {
      not_received: { class: 'bg-danger', label: 'Not Received' },
      received: { class: 'bg-success', label: 'Received' },
      not_transfer: { class: 'bg-danger', label: 'Not Transferred' },
      transfer: { class: 'bg-success', label: 'Transferred' },
      transferred: { class: 'bg-success', label: 'Transferred' },
    };
    const statusInfo = statusMap[status] || { class: 'bg-secondary', label: status || 'N/A' };
    return <span className={`badge ${statusInfo.class}`}>{statusInfo.label}</span>;
  };

  const canPay =
    can('leads.pay') &&
    currentBooking &&
    currentBooking.customerPayment !== 'received' &&
    currentBooking.workStatus !== 'cancel' &&
    currentBooking.latestPaymentStatus !== 'refund';

  const canRefund =
    can('leads.refund') &&
    currentBooking &&
    currentBooking.customerPayment === 'received' &&
    currentBooking.latestPaymentStatus !== 'refund' &&
    currentBooking.workStatus !== 'close';

  const handleProceedToPayment = () => {
    if (!currentBooking?.id) return;
    handleClose();
    navigate(`/payment/${currentBooking.id}`);
  };

  const handleRefundPayment = async () => {
    if (!currentBooking?.id) return;
    setRefunding(true);
    setFeedback({ type: '', message: '' });
    try {
      const reasonText =
        refundReason.trim() || 'Refunded by admin (no partner assigned / cancelled)';
      await paymentAPI.refund(currentBooking.id, reasonText);
      const updated = await bookingsAPI.getById(currentBooking.id);
      if (updated) {
        setDetailData(updated);
        syncFormWithBooking(updated);
      }
      setShowRefundConfirm(false);
      setRefundReason('');
      if (onBookingUpdated) {
        onBookingUpdated(updated);
      }
      setFeedback({
        type: 'success',
        message: `Payment of ${formatCurrency(currentBooking.total)} refunded and booking cancelled successfully!`,
      });
    } catch (err) {
      console.error('Refund error:', err);
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message ||
          err.message ||
          'Failed to process refund. Please try again.',
      });
    } finally {
      setRefunding(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!currentBooking?.id) return;

    setStatusSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        workStatus,
        customerPayment,
        partnerPayment,
      };
      if (workStatus === 'cancel') {
        payload.cancellationReason = cancellationReason.trim() || 'Cancelled by admin';
      }

      const response = await bookingsAPI.updateStatus(currentBooking.id, payload);
      const updated = response?.data || response;
      setDetailData(updated);
      syncFormWithBooking(updated);
      await fetchEligiblePartners(currentBooking.id);
      if (onBookingUpdated) {
        onBookingUpdated(updated);
      }
      setFeedback({
        type: 'success',
        message: 'Lead status and all related records updated successfully!',
      });
    } catch (err) {
      console.error('Status update error:', err);
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message ||
          err.message ||
          'Failed to update lead status. Please try again.',
      });
    } finally {
      setStatusSaving(false);
    }
  };

  const handleReassignSubmit = async (autoAssign = false) => {
    if (!currentBooking?.id) return;
    if (!autoAssign && !selectedPartnerId) {
      setFeedback({
        type: 'warning',
        message: 'Please select an eligible partner or click Auto-Assign Next Eligible Partner.',
      });
      return;
    }

    setReassignSaving(true);
    setFeedback({ type: '', message: '' });

    try {
      const payload = {
        reason: reassignReason.trim() || 'Re-assigned by admin',
      };
      if (!autoAssign && selectedPartnerId) {
        payload.partnerId = Number(selectedPartnerId);
      }

      const response = await bookingsAPI.reassignPartner(currentBooking.id, payload);
      const updated = response?.data || response;
      setDetailData(updated);
      syncFormWithBooking(updated);
      setReassignReason('');
      await fetchEligiblePartners(currentBooking.id);
      if (onBookingUpdated) {
        onBookingUpdated(updated);
      }
      setFeedback({
        type: 'success',
        message: `Lead successfully re-assigned to ${updated?.acceptedPartnerName || 'partner'}!`,
      });
    } catch (err) {
      console.error('Reassign error:', err);
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message ||
          err.message ||
          'Failed to re-assign lead. Please check partner eligibility.',
      });
    } finally {
      setReassignSaving(false);
    }
  };

  const eligiblePartners = eligibleInfo?.partners || eligibleInfo?.eligiblePartners || [];
  const otherEligiblePartners = eligiblePartners.filter(
    (p) => !(p.isCurrentPartner || p.isCurrentlyAssigned)
  );
  const statusLogs = Array.isArray(currentBooking.statusLogs) ? currentBooking.statusLogs : [];
  const distributionLogs = Array.isArray(currentBooking.distributionLogs)
    ? currentBooking.distributionLogs
    : [];
  const notificationLogs = Array.isArray(currentBooking.notificationLogs)
    ? currentBooking.notificationLogs
    : [];
  const totalLogCount =
    statusLogs.length +
    distributionLogs.length +
    notificationLogs.length +
    (Array.isArray(currentBooking.leadHistory) ? currentBooking.leadHistory.length : 0);

  const getLogActionBadge = (action) => {
    const map = {
      booking_created_pending_payment: {
        class: 'bg-info-subtle text-dark border border-info',
        icon: 'bi-cart-plus',
        label: 'Order Created (Awaiting Payment)',
      },
      lead_broadcasted_after_payment: {
        class: 'bg-primary-subtle text-primary border border-primary',
        icon: 'bi-broadcast-pin',
        label: 'Payment Verified & Broadcasted to Partners',
      },
      paid_no_partner_available_manual_assignment_needed: {
        class: 'bg-warning-subtle text-dark border border-warning',
        icon: 'bi-exclamation-triangle',
        label: 'Paid — No Partner Available (Manual Assign Needed)',
      },
      partner_accepted_lead: {
        class: 'bg-success-subtle text-success border border-success',
        icon: 'bi-person-check-fill',
        label: 'Partner Accepted Lead',
      },
      partner_rejected_lead: {
        class: 'bg-danger-subtle text-danger border border-danger',
        icon: 'bi-person-x-fill',
        label: 'Partner Declined Lead',
      },
      partner_reassigned: {
        class: 'bg-warning-subtle text-dark border border-warning',
        icon: 'bi-arrow-repeat',
        label: 'Partner Assigned / Re-assigned by Admin',
      },
      status_updated: {
        class: 'bg-secondary-subtle text-dark border border-secondary',
        icon: 'bi-sliders',
        label: 'Status Updated',
      },
      payment_status_updated: {
        class: 'bg-success-subtle text-success border border-success',
        icon: 'bi-currency-rupee',
        label: 'Payment Status Updated',
      },
      payment_refunded: {
        class: 'bg-warning-subtle text-dark border border-warning',
        icon: 'bi-arrow-counterclockwise',
        label: 'Payment Refunded & Order Cancelled',
      },
      booking_cancelled: {
        class: 'bg-danger-subtle text-danger border border-danger',
        icon: 'bi-x-octagon-fill',
        label: 'Booking Cancelled',
      },
      booking_completed: {
        class: 'bg-success text-white',
        icon: 'bi-check-circle-fill',
        label: 'Booking Completed',
      },
    };
    const info = map[action] || {
      class: 'bg-light text-dark border',
      icon: 'bi-activity',
      label: String(action || 'Activity').replace(/_/g, ' '),
    };
    return (
      <span className={`badge ${info.class} fw-semibold`}>
        <i className={`bi ${info.icon} me-1`}></i>
        {info.label}
      </span>
    );
  };

  return (
    <div
      className="modal fade show"
      style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }}
      tabIndex="-1"
    >
      <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
        <div className="modal-content">
          <div className="modal-header border-bottom bg-light">
            <div className="d-flex align-items-center gap-3 flex-wrap">
              <h5 className="modal-title fw-semibold text-primary mb-0">
                <i className="bi bi-file-text me-2"></i>
                Lead #{currentBooking.bookingOrderId || currentBooking.id}
              </h5>
              {getStatusBadge(currentBooking.workStatus)}
              {currentBooking.pincode && (
                <span className="badge bg-dark-subtle text-dark border">
                  <i className="bi bi-geo-alt-fill me-1"></i>
                  Pincode: {currentBooking.pincode}
                </span>
              )}
            </div>
            <button type="button" className="btn-close" onClick={handleClose}></button>
          </div>

          {/* Navigation Tabs */}
          <div className="px-4 pt-3 bg-white border-bottom">
            <ul className="nav nav-tabs border-bottom-0">
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link fw-semibold ${activeTab === 'details' ? 'active text-primary' : 'text-muted'}`}
                  onClick={() => {
                    setActiveTab('details');
                    setFeedback({ type: '', message: '' });
                  }}
                >
                  <i className="bi bi-info-circle me-1"></i>
                  Lead Details
                </button>
              </li>
              {can('leads.status') && (
                <li className="nav-item">
                  <button
                    type="button"
                    className={`nav-link fw-semibold ${activeTab === 'status' ? 'active text-primary' : 'text-muted'}`}
                    onClick={() => {
                      setActiveTab('status');
                      setFeedback({ type: '', message: '' });
                    }}
                  >
                    <i className="bi bi-pencil-square me-1"></i>
                    Change Status
                  </button>
                </li>
              )}
              {can('leads.assign') && (
                <li className="nav-item">
                  <button
                    type="button"
                    className={`nav-link fw-semibold ${activeTab === 'reassign' ? 'active text-primary' : 'text-muted'}`}
                    onClick={() => {
                      setActiveTab('reassign');
                      setFeedback({ type: '', message: '' });
                      fetchEligiblePartners(currentBooking.id);
                    }}
                  >
                    <i className="bi bi-person-lines-fill me-1"></i>
                    Re-assign Partner
                    <span className="badge bg-primary-subtle text-primary ms-2">
                      {otherEligiblePartners.length} Eligible
                    </span>
                  </button>
                </li>
              )}
              {can('leads.logs.view') && (
                <li className="nav-item">
                  <button
                    type="button"
                    className={`nav-link fw-semibold ${activeTab === 'logs' ? 'active text-primary' : 'text-muted'}`}
                    onClick={() => {
                      setActiveTab('logs');
                      setFeedback({ type: '', message: '' });
                      fetchBookingDetail(currentBooking.id);
                    }}
                  >
                    <i className="bi bi-journal-text me-1"></i>
                    Status Logs
                    {totalLogCount > 0 && (
                      <span className="badge bg-secondary-subtle text-dark ms-2">
                        {totalLogCount}
                      </span>
                    )}
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="modal-body py-4">
            {feedback.message && (
              <div
                className={`alert alert-${feedback.type || 'info'} alert-dismissible fade show mb-3`}
                role="alert"
              >
                <i
                  className={`bi ${
                    feedback.type === 'success'
                      ? 'bi-check-circle-fill'
                      : feedback.type === 'danger'
                        ? 'bi-exclamation-triangle-fill'
                        : 'bi-info-circle-fill'
                  } me-2`}
                ></i>
                {feedback.message}
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setFeedback({ type: '', message: '' })}
                ></button>
              </div>
            )}

            {detailLoading && (
              <div className="text-center py-2 text-muted small">
                <span className="spinner-border spinner-border-sm me-2"></span>
                Refreshing lead details...
              </div>
            )}

            {/* ==================== TAB 1: LEAD DETAILS ==================== */}
            {activeTab === 'details' && (
              <div className="row g-4">
                {currentBooking.customerPayment === 'received' &&
                  !currentBooking.acceptedPartnerId &&
                  currentBooking.workStatus !== 'cancel' && (
                    <div className="col-12">
                      <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center gap-2 mb-0">
                        <div>
                          <i className="bi bi-exclamation-triangle-fill me-2"></i>
                          <strong>Payment Received — Awaiting Partner Assignment:</strong> No
                          partner has accepted this lead yet. You can manually assign an eligible
                          partner or refund the customer.
                        </div>
                        <div className="d-flex gap-2">
                          {can('leads.assign') && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary fw-semibold"
                              onClick={() => setActiveTab('reassign')}
                            >
                              <i className="bi bi-person-check-fill me-1"></i>
                              Assign Partner Manually
                            </button>
                          )}
                          {canRefund && (
                            <button
                              type="button"
                              className="btn btn-sm btn-danger fw-semibold"
                              onClick={() => setShowRefundConfirm(true)}
                            >
                              <i className="bi bi-arrow-counterclockwise me-1"></i>
                              Refund Payment
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                {showRefundConfirm && canRefund && (
                  <div className="col-12">
                    <div className="card border-danger bg-danger-subtle">
                      <div className="card-body">
                        <h6 className="fw-bold text-danger mb-2">
                          <i className="bi bi-arrow-counterclockwise me-2"></i>
                          Confirm Refund of {formatCurrency(currentBooking.total)}
                        </h6>
                        <p className="small text-dark mb-2">
                          This will initiate a refund of{' '}
                          <strong>{formatCurrency(currentBooking.total)}</strong> to the customer
                          and mark this booking as <strong>Cancelled</strong>.
                        </p>
                        <div className="mb-3">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Enter refund reason (e.g., No partner available in area)"
                            value={refundReason}
                            onChange={(e) => setRefundReason(e.target.value)}
                            disabled={refunding}
                          />
                        </div>
                        <div className="d-flex justify-content-end gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => setShowRefundConfirm(false)}
                            disabled={refunding}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger fw-semibold"
                            onClick={handleRefundPayment}
                            disabled={refunding}
                          >
                            {refunding ? (
                              <>
                                <span className="spinner-border spinner-border-sm me-1"></span>
                                Processing Refund...
                              </>
                            ) : (
                              <>
                                <i className="bi bi-check2-circle me-1"></i>
                                Confirm &amp; Refund {formatCurrency(currentBooking.total)}
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Booking & Partner Summary */}
                <div className="col-md-6">
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-person me-2"></i>Client Information
                  </h6>
                  <div className="card bg-light h-100">
                    <div className="card-body">
                      <div className="row g-2">
                        <div className="col-6">
                          <label className="text-muted small mb-1">Client Name</label>
                          <div className="fw-semibold">{currentBooking.clientName || 'N/A'}</div>
                        </div>
                        <div className="col-6">
                          <label className="text-muted small mb-1">Client Phone</label>
                          <div className="fw-semibold">{currentBooking.clientPhone || 'N/A'}</div>
                        </div>
                        <div className="col-12">
                          <label className="text-muted small mb-1">Client Email</label>
                          <div className="fw-semibold">{currentBooking.clientEmail || 'N/A'}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-md-6">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold mb-0 text-primary">
                      <i className="bi bi-person-badge me-2"></i>Assigned Partner
                    </h6>
                    {currentBooking.workStatus !== 'close' && can('leads.assign') && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => setActiveTab('reassign')}
                      >
                        <i className="bi bi-arrow-repeat me-1"></i>
                        Re-assign
                      </button>
                    )}
                  </div>
                  <div className="card bg-light h-100">
                    <div className="card-body">
                      {currentBooking.acceptedPartnerId ? (
                        <div className="row g-2">
                          <div className="col-6">
                            <label className="text-muted small mb-1">Partner Name</label>
                            <div className="fw-semibold">
                              {currentBooking.acceptedPartnerName ||
                                `Partner #${currentBooking.acceptedPartnerId}`}
                            </div>
                          </div>
                          <div className="col-6">
                            <label className="text-muted small mb-1">Partner Phone</label>
                            <div className="fw-semibold">
                              {currentBooking.acceptedPartnerPhone || 'N/A'}
                            </div>
                          </div>
                          <div className="col-12">
                            <label className="text-muted small mb-1">Assigned At</label>
                            <div className="fw-semibold">
                              {formatDateTime(currentBooking.acceptedAt)}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="d-flex flex-column justify-content-center align-items-start h-100">
                          <span className="badge bg-warning text-dark mb-2">
                            No Partner Assigned
                          </span>
                          <span className="text-muted small">
                            Use the Re-assign Partner tab to assign an eligible partner for pincode{' '}
                            <strong>{currentBooking.pincode || 'N/A'}</strong>.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Work Information */}
                <div className="col-12">
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-calendar-check me-2"></i>Work & Address Information
                  </h6>
                  <div className="card bg-light">
                    <div className="card-body">
                      <div className="row g-3">
                        <div className="col-md-3">
                          <label className="text-muted small mb-1">Work Date</label>
                          <div className="fw-semibold">{formatDate(currentBooking.workDate)}</div>
                        </div>
                        <div className="col-md-3">
                          <label className="text-muted small mb-1">Work Time</label>
                          <div className="fw-semibold">{formatTime(currentBooking.workTime)}</div>
                        </div>
                        <div className="col-md-2">
                          <label className="text-muted small mb-1">Pincode</label>
                          <div className="fw-semibold">{currentBooking.pincode || 'N/A'}</div>
                        </div>
                        <div className="col-md-4">
                          <label className="text-muted small mb-1">Address</label>
                          <div className="fw-semibold">
                            {currentBooking.fullAddress || currentBooking.locationName || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Booked Services */}
                {Array.isArray(currentBooking.items) && currentBooking.items.length > 0 && (
                  <div className="col-12">
                    <h6 className="fw-bold mb-2 text-primary">
                      <i className="bi bi-tools me-2"></i>Booked Services
                    </h6>
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Service</th>
                            <th className="text-center">Qty</th>
                            <th className="text-end">Price</th>
                            <th className="text-end">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentBooking.items.map((item) => (
                            <tr key={item.id}>
                              <td>{item.serviceName || `Service #${item.serviceId}`}</td>
                              <td className="text-center">{item.qty}</td>
                              <td className="text-end">{formatCurrency(item.salePrice || item.price)}</td>
                              <td className="text-end fw-semibold">
                                {formatCurrency(item.amount || (item.salePrice || item.price) * item.qty)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Payment & Status Summary */}
                <div className="col-md-7">
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-currency-rupee me-2"></i>Payment Breakdown
                  </h6>
                  <div className="card bg-light">
                    <div className="card-body">
                      <div className="row g-3">
                        <div className="col-6 col-sm-3">
                          <label className="text-muted small mb-1">Sub Total</label>
                          <div className="fw-bold">{formatCurrency(currentBooking.subTotal)}</div>
                        </div>
                        <div className="col-6 col-sm-3">
                          <label className="text-muted small mb-1">Visiting Fee</label>
                          <div className="fw-semibold">
                            {formatCurrency(currentBooking.visitingFee)}
                          </div>
                        </div>
                        <div className="col-6 col-sm-3">
                          <label className="text-muted small mb-1">Platform Fee</label>
                          <div className="fw-semibold">
                            {formatCurrency(currentBooking.platformFee)}
                          </div>
                        </div>
                        <div className="col-6 col-sm-3">
                          <label className="text-muted small mb-1">Total</label>
                          <div className="fw-bold text-success">
                            {formatCurrency(currentBooking.total)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="col-md-5">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h6 className="fw-bold mb-0 text-primary">
                      <i className="bi bi-list-check me-2"></i>Status Summary
                    </h6>
                    {can('leads.status') && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => setActiveTab('status')}
                      >
                        <i className="bi bi-pencil-square me-1"></i>
                        Change Status
                      </button>
                    )}
                  </div>
                  <div className="card bg-light">
                    <div className="card-body">
                      <div className="row g-2">
                        <div className="col-4">
                          <label className="text-muted small mb-1">Work Status</label>
                          <div>{getStatusBadge(currentBooking.workStatus)}</div>
                        </div>
                        <div className="col-4">
                          <label className="text-muted small mb-1">Customer Pay</label>
                          <div>{getPaymentBadge(currentBooking.customerPayment)}</div>
                        </div>
                        <div className="col-4">
                          <label className="text-muted small mb-1">Partner Pay</label>
                          <div>{getPaymentBadge(currentBooking.partnerPayment)}</div>
                        </div>
                        {currentBooking.cancellationReason && (
                          <div className="col-12 mt-2">
                            <label className="text-muted small mb-1">Cancellation Reason</label>
                            <div className="text-danger small fw-semibold">
                              {currentBooking.cancellationReason}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bill Receipt Section (Directly Below Payment Breakdown in Lead Details) */}
                {can('leads.receipt') && (
                  <div className="col-12">
                    <div className="card border-primary-subtle shadow-sm">
                      <div className="card-body py-3">
                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                          <div>
                            <h6 className="fw-bold mb-1 text-primary d-flex align-items-center gap-2">
                              <i className="bi bi-receipt-cutoff"></i>
                              Customer Bill Receipt &amp; Invoice
                            </h6>
                            <small className="text-muted">
                              Preview the live bill receipt, download the PDF invoice, or share it
                              with the customer via WhatsApp, Email (SES/SMTP), or Link.
                            </small>
                          </div>

                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={`btn btn-sm fw-semibold ${
                                showReceiptPreview ? 'btn-primary' : 'btn-outline-primary'
                              }`}
                              onClick={() => {
                                const next = !showReceiptPreview;
                                setShowReceiptPreview(next);
                                if (next && !receiptHtml) {
                                  loadReceiptPreview(currentBooking.id);
                                }
                              }}
                            >
                              <i
                                className={`bi ${
                                  showReceiptPreview ? 'bi-eye-slash' : 'bi-eye'
                                } me-1`}
                              ></i>
                              {showReceiptPreview ? 'Hide Receipt Preview' : 'Preview Bill Receipt'}
                            </button>

                            <a
                              href={receiptAPI.getDownloadUrl(currentBooking.id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-sm btn-danger fw-semibold"
                            >
                              <i className="bi bi-file-earmark-pdf-fill me-1"></i>
                              Download PDF
                            </a>

                            <button
                              type="button"
                              className={`btn btn-sm fw-semibold ${
                                showSharePanel ? 'btn-success' : 'btn-outline-success'
                              }`}
                              onClick={() => {
                                const next = !showSharePanel;
                                setShowSharePanel(next);
                                if (next && !emailConfig) {
                                  loadReceiptPreview(currentBooking.id);
                                }
                              }}
                            >
                              <i className="bi bi-share-fill me-1"></i>
                              Share Receipt
                            </button>
                          </div>
                        </div>

                        {/* Share Receipt Options (WhatsApp, Email via SES/SMTP, Copy/Share Link) */}
                        {showSharePanel && (
                          <div className="mt-3 pt-3 border-top">
                            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                              <div className="d-flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-success fw-semibold"
                                  onClick={handleShareViaWhatsApp}
                                >
                                  <i className="bi bi-whatsapp me-1"></i>
                                  Share on WhatsApp ({currentBooking.clientPhone || 'Customer'})
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-dark fw-semibold"
                                  onClick={handleCopyReceiptLink}
                                >
                                  <i className="bi bi-link-45deg me-1"></i>
                                  Share / Copy Receipt Link
                                </button>

                                <a
                                  href={receiptAPI.getPreviewUrl(currentBooking.id)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn btn-sm btn-outline-secondary fw-semibold"
                                >
                                  <i className="bi bi-printer me-1"></i>
                                  Print Receipt
                                </a>
                              </div>

                              {emailConfig && can('settings.edit') && (
                                <div className="d-flex align-items-center gap-2">
                                  <button
                                    type="button"
                                    className={`btn btn-sm fw-semibold ${
                                      emailConfig.isEnabled
                                        ? 'btn-success'
                                        : 'btn-outline-secondary'
                                    }`}
                                    onClick={() =>
                                      handleToggleMailFlag({ isEnabled: !emailConfig.isEnabled })
                                    }
                                  >
                                    <i
                                      className={`bi ${
                                        emailConfig.isEnabled ? 'bi-toggle-on' : 'bi-toggle-off'
                                      } me-1`}
                                    ></i>
                                    {emailConfig.isEnabled ? 'Mail ON' : 'Mail OFF'}
                                  </button>

                                  <div className="btn-group btn-group-sm" role="group">
                                    <button
                                      type="button"
                                      className={`btn ${
                                        emailConfig.provider === 'SES'
                                          ? 'btn-primary fw-semibold'
                                          : 'btn-outline-secondary'
                                      }`}
                                      onClick={() => handleToggleMailFlag({ provider: 'SES' })}
                                    >
                                      AWS SES
                                    </button>
                                    <button
                                      type="button"
                                      className={`btn ${
                                        emailConfig.provider === 'SMTP'
                                          ? 'btn-primary fw-semibold'
                                          : 'btn-outline-secondary'
                                      }`}
                                      onClick={() => handleToggleMailFlag({ provider: 'SMTP' })}
                                    >
                                      SMTP
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Email Dispatch Input Row */}
                            <div className="row g-2 align-items-center">
                              <div className="col-md-8">
                                <div className="input-group input-group-sm">
                                  <span className="input-group-text bg-light fw-semibold">
                                    <i className="bi bi-envelope me-1"></i>Email To
                                  </span>
                                  <input
                                    type="email"
                                    className="form-control"
                                    placeholder="Enter customer email to send PDF receipt..."
                                    value={recipientEmail}
                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                  />
                                </div>
                              </div>
                              <div className="col-md-4">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary fw-semibold w-100"
                                  disabled={
                                    sendingEmail || (emailConfig && !emailConfig.isEnabled)
                                  }
                                  onClick={handleSendReceiptEmail}
                                >
                                  {sendingEmail ? (
                                    <>
                                      <span className="spinner-border spinner-border-sm me-1"></span>
                                      Sending via {emailConfig?.provider || 'Mail'}...
                                    </>
                                  ) : (
                                    <>
                                      <i className="bi bi-send-check-fill me-1"></i>
                                      Send Email ({emailConfig?.provider || 'SES/SMTP'})
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Inline Live Receipt Preview */}
                        {showReceiptPreview && (
                          <div className="mt-3 pt-3 border-top">
                            {receiptLoading ? (
                              <div className="text-center py-4">
                                <div className="spinner-border spinner-border-sm text-primary me-2"></div>
                                <span className="text-muted">Generating Bill Receipt...</span>
                              </div>
                            ) : receiptHtml ? (
                              <div
                                className="border rounded-3 overflow-hidden bg-white shadow-sm"
                                dangerouslySetInnerHTML={{ __html: receiptHtml }}
                              />
                            ) : (
                              <div className="alert alert-light border text-center py-3 mb-0">
                                Unable to load inline preview. Click{' '}
                                <strong>Download PDF</strong> above to view the receipt.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Lead Assignment History */}
                {Array.isArray(currentBooking.leadHistory) &&
                  currentBooking.leadHistory.length > 0 && (
                    <div className="col-12">
                      <h6 className="fw-bold mb-2 text-primary">
                        <i className="bi bi-clock-history me-2"></i>Lead Dispatch & Re-assignment
                        History
                      </h6>
                      <div className="table-responsive">
                        <table className="table table-sm table-bordered align-middle mb-0">
                          <thead className="table-light">
                            <tr>
                              <th>Round</th>
                              <th>Partner</th>
                              <th>Phone</th>
                              <th>Lead Status</th>
                              <th>Assigned At</th>
                              <th>Ended At</th>
                              <th>Reason / Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {currentBooking.leadHistory.map((row) => (
                              <tr key={row.id}>
                                <td className="fw-semibold">#{row.dispatchRound}</td>
                                <td>{row.partnerName || `Partner #${row.partnerId}`}</td>
                                <td>{row.partnerPhone || 'N/A'}</td>
                                <td>{getLeadStatusBadge(row.status)}</td>
                                <td className="small">{formatDateTime(row.assignedAt)}</td>
                                <td className="small">{formatDateTime(row.endedAt)}</td>
                                <td className="small text-muted">
                                  {row.reassignmentReason || '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* ==================== TAB 2: CHANGE STATUS ==================== */}
            {activeTab === 'status' && (
              <form onSubmit={handleStatusSubmit}>
                <div className="card border-0 bg-light mb-3">
                  <div className="card-body">
                    <h6 className="fw-bold text-primary mb-3">
                      <i className="bi bi-sliders me-2"></i>Update Lead & Payment Status
                    </h6>
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Work Status</label>
                        <select
                          className="form-select"
                          value={workStatus}
                          onChange={(e) => setWorkStatus(e.target.value)}
                          disabled={statusSaving}
                        >
                          {WORK_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Customer Payment</label>
                        <select
                          className="form-select"
                          value={customerPayment}
                          onChange={(e) => setCustomerPayment(e.target.value)}
                          disabled={statusSaving}
                        >
                          {CUSTOMER_PAYMENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label fw-semibold">Partner Payment</label>
                        <select
                          className="form-select"
                          value={partnerPayment}
                          onChange={(e) => setPartnerPayment(e.target.value)}
                          disabled={statusSaving}
                        >
                          {PARTNER_PAYMENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {workStatus === 'cancel' && (
                        <div className="col-12">
                          <label className="form-label fw-semibold text-danger">
                            Cancellation Reason
                          </label>
                          <textarea
                            className="form-control"
                            rows="2"
                            placeholder="Enter reason for cancelling this lead..."
                            value={cancellationReason}
                            onChange={(e) => setCancellationReason(e.target.value)}
                            disabled={statusSaving}
                          />
                        </div>
                      )}
                    </div>

                    <div className="alert alert-info mt-3 mb-0 small">
                      <i className="bi bi-diagram-3 me-2"></i>
                      <strong>Automatic Table Sync:</strong> Saving changes updates{' '}
                      <code>bookings</code>, <code>booking_partner_leads</code> (status &amp; end
                      timestamps), <code>partner_availability</code> (active job counters),{' '}
                      <code>booking_logs</code>, and <code>lead_distribution_logs</code>.
                    </div>
                  </div>
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button
                    type="submit"
                    className="btn btn-primary fw-semibold"
                    disabled={statusSaving}
                  >
                    {statusSaving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        Updating Status...
                      </>
                    ) : (
                      <>
                        <i className="bi bi-check2-circle me-2"></i>
                        Save Status Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* ==================== TAB 3: RE-ASSIGN PARTNER ==================== */}
            {activeTab === 'reassign' && (
              <div>
                <div className="card bg-light border-0 mb-3">
                  <div className="card-body py-3">
                    <div className="row align-items-center g-3">
                      <div className="col-md-4">
                        <div className="text-muted small">Service Pincode</div>
                        <div className="fw-bold fs-6">
                          <i className="bi bi-geo-alt-fill text-danger me-1"></i>
                          {eligibleInfo?.pincode || currentBooking.pincode || 'N/A'}
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="text-muted small">Currently Assigned Partner</div>
                        <div className="fw-bold">
                          {currentBooking.acceptedPartnerId ? (
                            <>
                              {currentBooking.acceptedPartnerName ||
                                `Partner #${currentBooking.acceptedPartnerId}`}{' '}
                              <span className="text-muted fw-normal small">
                                ({currentBooking.acceptedPartnerPhone || 'N/A'})
                              </span>
                            </>
                          ) : (
                            <span className="text-warning-emphasis">Unassigned</span>
                          )}
                        </div>
                      </div>
                      <div className="col-md-4 text-md-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => fetchEligiblePartners(currentBooking.id)}
                          disabled={eligibleLoading || reassignSaving}
                        >
                          <i className="bi bi-arrow-clockwise me-1"></i>
                          Refresh Eligible Partners
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {currentBooking.workStatus === 'close' ? (
                  <div className="alert alert-warning">
                    <i className="bi bi-lock-fill me-2"></i>
                    This booking is already marked as <strong>Closed</strong>. Change the work
                    status first if you need to re-assign it.
                  </div>
                ) : (
                  <>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Re-assignment Reason / Admin Note
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g., Partner unavailable for scheduled time slot"
                        value={reassignReason}
                        onChange={(e) => setReassignReason(e.target.value)}
                        disabled={reassignSaving}
                      />
                    </div>

                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="fw-bold text-primary mb-0">
                        <i className="bi bi-people-fill me-2"></i>
                        Eligible Partners in Pincode{' '}
                        {eligibleInfo?.pincode || currentBooking.pincode || ''}
                      </h6>
                      {otherEligiblePartners.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary fw-semibold"
                          onClick={() => handleReassignSubmit(true)}
                          disabled={reassignSaving}
                        >
                          <i className="bi bi-magic me-1"></i>
                          Auto-Assign Next Best Partner
                        </button>
                      )}
                    </div>

                    {eligibleLoading ? (
                      <div className="text-center py-4">
                        <div className="spinner-border text-primary" role="status"></div>
                        <div className="mt-2 text-muted small">
                          Checking active partners with valid subscriptions &amp; remaining leads...
                        </div>
                      </div>
                    ) : eligiblePartners.length === 0 ? (
                      <div className="alert alert-warning">
                        <i className="bi bi-exclamation-circle me-2"></i>
                        No eligible partners found for pincode{' '}
                        <strong>{eligibleInfo?.pincode || currentBooking.pincode || 'N/A'}</strong>.
                        An eligible partner must have an <strong>active account</strong>, map to this{' '}
                        <strong>service pincode</strong>, and hold an{' '}
                        <strong>active subscription with remaining leads &gt; 0</strong>.
                      </div>
                    ) : (
                      <div className="table-responsive mb-3">
                        <table className="table table-hover table-bordered align-middle mb-0">
                          <thead className="table-light">
                            <tr>
                              <th style={{ width: '50px' }} className="text-center">
                                Select
                              </th>
                              <th>Partner</th>
                              <th>Category</th>
                              <th>Availability</th>
                              <th>Active Jobs</th>
                              <th>Subscription Package</th>
                              <th>Remaining Leads</th>
                              <th>Valid Till</th>
                            </tr>
                          </thead>
                          <tbody>
                            {eligiblePartners.map((partner) => {
                              const isCurrent = Boolean(
                                partner.isCurrentPartner || partner.isCurrentlyAssigned
                              );
                              const isSelected =
                                String(selectedPartnerId) === String(partner.partnerId);
                              return (
                                <tr
                                  key={partner.partnerId}
                                  className={
                                    isCurrent
                                      ? 'table-secondary'
                                      : isSelected
                                        ? 'table-primary'
                                        : ''
                                  }
                                  style={{ cursor: isCurrent ? 'not-allowed' : 'pointer' }}
                                  onClick={() => {
                                    if (!isCurrent) {
                                      setSelectedPartnerId(String(partner.partnerId));
                                    }
                                  }}
                                >
                                  <td className="text-center">
                                    <input
                                      type="radio"
                                      name="eligiblePartner"
                                      className="form-check-input"
                                      disabled={isCurrent || reassignSaving}
                                      checked={isSelected}
                                      onChange={() =>
                                        setSelectedPartnerId(String(partner.partnerId))
                                      }
                                    />
                                  </td>
                                  <td>
                                    <div className="fw-semibold">
                                      {partner.partnerName || partner.name}
                                      {isCurrent && (
                                        <span className="badge bg-secondary ms-2">
                                          Current Partner
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-muted small">
                                      {partner.partnerPhone || partner.phone}
                                    </div>
                                  </td>
                                  <td>{partner.categoryName || 'N/A'}</td>
                                  <td>
                                    <span
                                      className={`badge ${
                                        partner.isBusy
                                          ? 'bg-danger'
                                          : partner.isOnline && partner.isAvailable
                                            ? 'bg-success'
                                            : partner.isOnline
                                              ? 'bg-info text-dark'
                                              : 'bg-secondary'
                                      }`}
                                      title={partner.busyReason || ''}
                                    >
                                      {partner.isBusy
                                        ? 'Busy'
                                        : partner.isOnline && partner.isAvailable
                                          ? 'Online & Available'
                                          : partner.isOnline
                                            ? 'Online'
                                            : 'Offline'}
                                    </span>
                                  </td>
                                  <td className="fw-semibold text-center">{partner.activeJobs}</td>
                                  <td>{partner.packageName || `Sub #${partner.subscriptionId}`}</td>
                                  <td>
                                    <span className="badge bg-success-subtle text-success border border-success">
                                      {partner.remainingLeads} / {partner.allocatedLeads} Leads
                                    </span>
                                  </td>
                                  <td className="small">{formatDate(partner.planEndDate)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    <div className="d-flex justify-content-end gap-2">
                      <button
                        type="button"
                        className="btn btn-primary fw-semibold"
                        disabled={
                          reassignSaving ||
                          !selectedPartnerId ||
                          otherEligiblePartners.length === 0
                        }
                        onClick={() => handleReassignSubmit(false)}
                      >
                        {reassignSaving ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2"></span>
                            Re-assigning Lead...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-person-check-fill me-2"></i>
                            Re-assign to Selected Partner
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ==================== TAB 4: STATUS & ACTIVITY LOGS ==================== */}
            {activeTab === 'logs' && (
              <div className="d-flex flex-column gap-4">
                <div className="d-flex flex-wrap justify-content-between align-items-center bg-light p-3 rounded border">
                  <div>
                    <h6 className="fw-bold mb-1 text-primary">
                      <i className="bi bi-activity me-2"></i>
                      Real-Time Order, Broadcast &amp; Notification Logs
                    </h6>
                    <div className="text-muted small">
                      Complete audit trail of order creation, payment verification, partner broadcast,
                      lead acceptance, and push notifications.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary fw-semibold"
                    onClick={() => fetchBookingDetail(currentBooking.id)}
                    disabled={detailLoading}
                  >
                    <i className="bi bi-arrow-clockwise me-1"></i>
                    Refresh Logs
                  </button>
                </div>

                {/* 1. Booking Status & Lifecycle Timeline (booking_logs) */}
                <div>
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-clock-history me-2"></i>
                    1. Order &amp; Status Lifecycle Timeline ({statusLogs.length})
                  </h6>
                  {statusLogs.length === 0 ? (
                    <div className="alert alert-light border text-muted small mb-0">
                      No status lifecycle logs recorded for this booking yet.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th style={{ width: '175px' }}>Timestamp</th>
                            <th style={{ width: '280px' }}>Event / Action</th>
                            <th style={{ width: '180px' }}>Triggered By</th>
                            <th>Details / Metadata</th>
                          </tr>
                        </thead>
                        <tbody>
                          {statusLogs.map((log) => {
                            const meta =
                              log.metaData && typeof log.metaData === 'object'
                                ? log.metaData
                                : null;
                            return (
                              <tr key={log.id}>
                                <td className="small text-nowrap">
                                  {formatDateTime(log.createdAt)}
                                </td>
                                <td>{getLogActionBadge(log.action)}</td>
                                <td className="small">
                                  {log.actionByName ? (
                                    <div>
                                      <span className="fw-semibold">{log.actionByName}</span>
                                      {log.actionByRole && (
                                        <span className="badge bg-light text-dark border ms-1 text-capitalize">
                                          {log.actionByRole}
                                        </span>
                                      )}
                                      {log.actionByPhone && (
                                        <div className="text-muted">{log.actionByPhone}</div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-muted">System / Gateway</span>
                                  )}
                                </td>
                                <td className="small">
                                  {meta ? (
                                    <div className="d-flex flex-wrap gap-2">
                                      {Object.entries(meta).map(([k, v]) => (
                                        <span
                                          key={k}
                                          className="badge bg-light text-dark border fw-normal"
                                        >
                                          <strong className="me-1">{k}:</strong>
                                          {Array.isArray(v)
                                            ? v.join(', ') || 'none'
                                            : typeof v === 'object' && v !== null
                                              ? JSON.stringify(v)
                                              : String(v ?? '-')}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-muted">-</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 2. Partner Broadcast & Bucket Status (leadHistory + distributionLogs) */}
                <div>
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-broadcast me-2"></i>
                    2. Partner Broadcast &amp; Lead Bucket Status (
                    {Array.isArray(currentBooking.leadHistory)
                      ? currentBooking.leadHistory.length
                      : 0}
                    )
                  </h6>
                  {!Array.isArray(currentBooking.leadHistory) ||
                  currentBooking.leadHistory.length === 0 ? (
                    <div className="alert alert-light border text-muted small mb-0">
                      No partner leads have been broadcasted or assigned for this order yet.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th>Round</th>
                            <th>Partner</th>
                            <th>Phone</th>
                            <th>Current Bucket Status</th>
                            <th>Notification Sent</th>
                            <th>Broadcasted / Assigned At</th>
                            <th>Ended At</th>
                            <th>Notes / Reason</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentBooking.leadHistory.map((row) => (
                            <tr key={row.id}>
                              <td className="fw-semibold">#{row.dispatchRound}</td>
                              <td className="fw-semibold">
                                {row.partnerName || `Partner #${row.partnerId}`}
                              </td>
                              <td>{row.partnerPhone || 'N/A'}</td>
                              <td>{getLeadStatusBadge(row.status)}</td>
                              <td>
                                {row.notificationSent ? (
                                  <span className="badge bg-success-subtle text-success border border-success">
                                    <i className="bi bi-bell-fill me-1"></i>Sent
                                  </span>
                                ) : (
                                  <span className="badge bg-secondary-subtle text-secondary">
                                    No
                                  </span>
                                )}
                              </td>
                              <td className="small">{formatDateTime(row.assignedAt)}</td>
                              <td className="small">{formatDateTime(row.endedAt)}</td>
                              <td className="small text-muted">
                                {row.reassignmentReason || '-'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. Real-Time Push Notification Delivery Logs (notifications) */}
                <div>
                  <h6 className="fw-bold mb-2 text-primary">
                    <i className="bi bi-bell me-2"></i>
                    3. Push Notification Delivery Logs ({notificationLogs.length})
                  </h6>
                  {notificationLogs.length === 0 ? (
                    <div className="alert alert-light border text-muted small mb-0">
                      No push notifications recorded for this booking yet.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th style={{ width: '170px' }}>Sent At</th>
                            <th>Recipient</th>
                            <th>Role / Category</th>
                            <th>Notification Type</th>
                            <th>Message</th>
                            <th>FCM Delivery</th>
                          </tr>
                        </thead>
                        <tbody>
                          {notificationLogs.map((n) => (
                            <tr key={n.id}>
                              <td className="small text-nowrap">{formatDateTime(n.createdAt)}</td>
                              <td>
                                <div className="fw-semibold">
                                  {n.userName || `User #${n.userId}`}
                                </div>
                                <div className="text-muted small">{n.userPhone || ''}</div>
                              </td>
                              <td className="small">
                                <span className="badge bg-light text-dark border text-capitalize">
                                  {n.userRole || 'user'}
                                </span>
                                {n.partnerCategory && (
                                  <span className="badge bg-primary-subtle text-primary border border-primary ms-1">
                                    {n.partnerCategory}
                                  </span>
                                )}
                              </td>
                              <td>
                                <code className="small">{n.type}</code>
                              </td>
                              <td className="small">
                                <div className="fw-semibold">{n.title}</div>
                                <div className="text-muted">{n.body}</div>
                              </td>
                              <td>
                                {n.deliveryStatus === 'sent' ? (
                                  <span className="badge bg-success-subtle text-success border border-success">
                                    <i className="bi bi-check2-all me-1"></i>
                                    Delivered (FCM:{' '}
                                    {n.providerResponse?.successCount ?? 1})
                                  </span>
                                ) : n.deliveryStatus === 'failed' ? (
                                  <span
                                    className="badge bg-danger-subtle text-danger border border-danger"
                                    title={n.failureReason || ''}
                                  >
                                    <i className="bi bi-exclamation-circle me-1"></i>
                                    Failed ({n.failureReason || 'No active token'})
                                  </span>
                                ) : (
                                  <span className="badge bg-secondary-subtle text-secondary border">
                                    {n.deliveryStatus || 'Stored'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer border-top d-flex justify-content-between">
            <div>
              {currentBooking?.latestPaymentStatus === 'refund' ? (
                <span className="badge bg-warning-subtle text-dark border border-warning px-3 py-2">
                  <i className="bi bi-arrow-counterclockwise me-1"></i>Payment Refunded
                </span>
              ) : currentBooking?.customerPayment === 'received' ? (
                <span className="badge bg-success-subtle text-success border border-success px-3 py-2">
                  <i className="bi bi-check-circle-fill me-1"></i>Payment Received
                </span>
              ) : null}
            </div>
            <div className="d-flex gap-2">
              {canRefund && !showRefundConfirm && (
                <button
                  type="button"
                  className="btn btn-outline-danger fw-semibold"
                  onClick={() => {
                    setActiveTab('details');
                    setShowRefundConfirm(true);
                  }}
                >
                  <i className="bi bi-arrow-counterclockwise me-2"></i>
                  Refund ({formatCurrency(currentBooking.total)})
                </button>
              )}
              {canPay && (
                <button
                  type="button"
                  className="btn btn-success fw-semibold"
                  onClick={handleProceedToPayment}
                >
                  <i className="bi bi-credit-card me-2"></i>
                  {currentBooking.latestPaymentStatus === 'failed'
                    ? `Retry Payment (${formatCurrency(currentBooking.total)})`
                    : `Make Payment (${formatCurrency(currentBooking.total)})`}
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={handleClose}>
                <i className="bi bi-x-circle me-2"></i>Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingModal;
