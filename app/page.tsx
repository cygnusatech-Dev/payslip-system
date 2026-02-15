'use client';

import { useState, useRef, useEffect } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface PayslipData {
  id?: string;
  employeeName: string;
  employeeId: string;
  department: string;
  designation: string;
  month: string;
  year: string;
  basicSalary: number;
  hra: number;
  da: number;
  specialAllowance: number;
  pf: number;
  tax: number;
  otherDeductions: number;
  email?: string;
}

export default function Home() {
  const [formData, setFormData] = useState<PayslipData>({
    employeeName: '',
    employeeId: '',
    department: '',
    designation: '',
    month: '',
    year: new Date().getFullYear().toString(),
    basicSalary: 0,
    hra: 0,
    da: 0,
    specialAllowance: 0,
    pf: 0,
    tax: 0,
    otherDeductions: 0,
    email: '',
  });

  const [showPayslip, setShowPayslip] = useState(false);
  const [savedPayslips, setSavedPayslips] = useState<PayslipData[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showSavedPayslips, setShowSavedPayslips] = useState(false);
  const [emailStatus, setEmailStatus] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);
  const payslipRef = useRef<HTMLDivElement>(null);

  // Load saved payslips from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('cygnusa_payslips');
    if (saved) {
      setSavedPayslips(JSON.parse(saved));
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['basicSalary', 'hra', 'da', 'specialAllowance', 'pf', 'tax', 'otherDeductions'].includes(name)
        ? parseFloat(value) || 0
        : value
    }));
  };

  const calculateTotals = (data: PayslipData = formData) => {
    const totalEarnings = data.basicSalary + data.hra + data.da + data.specialAllowance;
    const totalDeductions = data.pf + data.tax + data.otherDeductions;
    const netSalary = totalEarnings - totalDeductions;
    return { totalEarnings, totalDeductions, netSalary };
  };

  const handleGeneratePayslip = (e: React.FormEvent) => {
    e.preventDefault();
    setShowPayslip(true);
  };

  const handleReset = () => {
    setShowPayslip(false);
    setEmailStatus('');
    setFormData({
      employeeName: '',
      employeeId: '',
      department: '',
      designation: '',
      month: '',
      year: new Date().getFullYear().toString(),
      basicSalary: 0,
      hra: 0,
      da: 0,
      specialAllowance: 0,
      pf: 0,
      tax: 0,
      otherDeductions: 0,
      email: '',
    });
  };

  // Save payslip to localStorage
  const handleSavePayslip = () => {
    const id = Date.now().toString();
    const payslipToSave = { ...formData, id };
    const updated = [...savedPayslips, payslipToSave];
    setSavedPayslips(updated);
    localStorage.setItem('cygnusa_payslips', JSON.stringify(updated));
    alert('Payslip saved successfully!');
  };

  // Load a saved payslip
  const handleLoadPayslip = (payslip: PayslipData) => {
    setFormData(payslip);
    setShowPayslip(true);
    setShowSavedPayslips(false);
  };

  // Delete a saved payslip
  const handleDeletePayslip = (id: string) => {
    const updated = savedPayslips.filter(p => p.id !== id);
    setSavedPayslips(updated);
    localStorage.setItem('cygnusa_payslips', JSON.stringify(updated));
  };

  // Export to PDF
  const handleExportPDF = async () => {
    if (!payslipRef.current) return;

    setIsExporting(true);
    try {
      const canvas = await html2canvas(payslipRef.current, {
        scale: 2,
        logging: false,
        useCORS: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 10;

      pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);
      pdf.save(`${formData.employeeName}_${formData.month}_${formData.year}_Payslip.pdf`);
      alert('PDF exported successfully!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Send email
  const handleSendEmail = async () => {
    if (!formData.email) {
      alert('Please enter an email address');
      return;
    }

    setEmailStatus('Sending...');
    try {
      const response = await fetch('/api/send-payslip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payslipData: formData,
          totals: calculateTotals(),
        }),
      });

      if (response.ok) {
        setEmailStatus('Email sent successfully!');
        setTimeout(() => setEmailStatus(''), 3000);
      } else {
        setEmailStatus('Failed to send email');
      }
    } catch (error) {
      console.error('Error sending email:', error);
      setEmailStatus('Error sending email');
    }
  };

  // Handle CSV file upload for bulk generation
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n');
      const headers = lines[0].split(',').map(h => h.trim());

      const bulkPayslips: PayslipData[] = [];
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;

        const values = lines[i].split(',').map(v => v.trim());
        const payslip: any = {};

        headers.forEach((header, index) => {
          const value = values[index];
          if (['basicSalary', 'hra', 'da', 'specialAllowance', 'pf', 'tax', 'otherDeductions'].includes(header)) {
            payslip[header] = parseFloat(value) || 0;
          } else {
            payslip[header] = value;
          }
        });

        bulkPayslips.push(payslip as PayslipData);
      }

      // Save all bulk payslips
      const updated = [...savedPayslips, ...bulkPayslips.map(p => ({ ...p, id: Date.now().toString() + Math.random() }))];
      setSavedPayslips(updated);
      localStorage.setItem('cygnusa_payslips', JSON.stringify(updated));
      alert(`${bulkPayslips.length} payslips imported successfully!`);
      setShowBulkUpload(false);
    };

    reader.readAsText(file);
  };

  // Download CSV template
  const downloadCSVTemplate = () => {
    const template = `employeeName,employeeId,department,designation,month,year,basicSalary,hra,da,specialAllowance,pf,tax,otherDeductions,email
John Doe,EMP001,Engineering,Senior Developer,January,2026,50000,15000,5000,10000,6000,5000,0,john@example.com
Jane Smith,EMP002,HR,HR Manager,January,2026,45000,13500,4500,8000,5400,4500,0,jane@example.com`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'payslip_template.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const { totalEarnings, totalDeductions, netSalary } = calculateTotals();

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
          <h1 className="text-3xl font-bold text-center text-indigo-600 dark:text-indigo-400">
            CYGNUSA Technologies
          </h1>
          <p className="text-center text-gray-600 dark:text-gray-400 mt-2">
            Payslip Generation System
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            <button
              onClick={() => setShowSavedPayslips(!showSavedPayslips)}
              className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
            >
              View Saved ({savedPayslips.length})
            </button>
            <button
              onClick={() => setShowBulkUpload(!showBulkUpload)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
            >
              Bulk Upload
            </button>
            <button
              onClick={downloadCSVTemplate}
              className="bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold py-2 px-4 rounded-lg transition-colors duration-200"
            >
              Download Template
            </button>
          </div>
        </div>

        {/* Bulk Upload Section */}
        {showBulkUpload && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4">
              Bulk Payslip Upload
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Upload a CSV file with multiple employee payslip data. Download the template above to see the required format.
            </p>
            <input
              type="file"
              accept=".csv"
              onChange={handleCSVUpload}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 dark:file:bg-indigo-900 dark:file:text-indigo-300"
            />
          </div>
        )}

        {/* Saved Payslips Section */}
        {showSavedPayslips && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4">
              Saved Payslips
            </h2>
            {savedPayslips.length === 0 ? (
              <p className="text-gray-600 dark:text-gray-400">No saved payslips yet.</p>
            ) : (
              <div className="space-y-2">
                {savedPayslips.map((payslip) => (
                  <div
                    key={payslip.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-gray-800 dark:text-gray-200">
                        {payslip.employeeName} - {payslip.month} {payslip.year}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {payslip.employeeId} | {payslip.department}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleLoadPayslip(payslip)}
                        className="bg-green-600 hover:bg-green-700 text-white text-sm py-1 px-3 rounded transition-colors"
                      >
                        Load
                      </button>
                      <button
                        onClick={() => handleDeletePayslip(payslip.id!)}
                        className="bg-red-600 hover:bg-red-700 text-white text-sm py-1 px-3 rounded transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!showPayslip ? (
          /* Form */
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
            <form onSubmit={handleGeneratePayslip}>
              {/* Employee Information */}
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4 border-b pb-2">
                  Employee Information
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Employee Name *
                    </label>
                    <input
                      type="text"
                      name="employeeName"
                      value={formData.employeeName}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Employee ID *
                    </label>
                    <input
                      type="text"
                      name="employeeId"
                      value={formData.employeeId}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Department *
                    </label>
                    <input
                      type="text"
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Designation *
                    </label>
                    <input
                      type="text"
                      name="designation"
                      value={formData.designation}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Email (for sending payslip)
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Month *
                    </label>
                    <select
                      name="month"
                      value={formData.month}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    >
                      <option value="">Select Month</option>
                      {months.map(month => (
                        <option key={month} value={month}>{month}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Year *
                    </label>
                    <input
                      type="text"
                      name="year"
                      value={formData.year}
                      onChange={handleInputChange}
                      required
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Earnings */}
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4 border-b pb-2">
                  Earnings
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Basic Salary *
                    </label>
                    <input
                      type="number"
                      name="basicSalary"
                      value={formData.basicSalary || ''}
                      onChange={handleInputChange}
                      required
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      HRA
                    </label>
                    <input
                      type="number"
                      name="hra"
                      value={formData.hra || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Dearness Allowance (DA)
                    </label>
                    <input
                      type="number"
                      name="da"
                      value={formData.da || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Special Allowance
                    </label>
                    <input
                      type="number"
                      name="specialAllowance"
                      value={formData.specialAllowance || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200 mb-4 border-b pb-2">
                  Deductions
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Provident Fund (PF)
                    </label>
                    <input
                      type="number"
                      name="pf"
                      value={formData.pf || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Tax
                    </label>
                    <input
                      type="number"
                      name="tax"
                      value={formData.tax || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Other Deductions
                    </label>
                    <input
                      type="number"
                      name="otherDeductions"
                      value={formData.otherDeductions || ''}
                      onChange={handleInputChange}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-center">
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-8 rounded-lg transition-colors duration-200"
                >
                  Generate Payslip
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Payslip Display */
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
            <div ref={payslipRef} className="border-4 border-indigo-600 dark:border-indigo-400 rounded-lg p-6 bg-white">
              {/* Company Header */}
              <div className="text-center mb-6 border-b-2 pb-4">
                <h1 className="text-3xl font-bold text-indigo-600">
                  CYGNUSA Technologies
                </h1>
                <p className="text-gray-600 text-sm mt-2">
                  Salary Slip for the month of {formData.month} {formData.year}
                </p>
              </div>

              {/* Employee Details */}
              <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
                <div>
                  <p className="text-gray-600">Employee Name:</p>
                  <p className="font-semibold text-gray-800">{formData.employeeName}</p>
                </div>
                <div>
                  <p className="text-gray-600">Employee ID:</p>
                  <p className="font-semibold text-gray-800">{formData.employeeId}</p>
                </div>
                <div>
                  <p className="text-gray-600">Department:</p>
                  <p className="font-semibold text-gray-800">{formData.department}</p>
                </div>
                <div>
                  <p className="text-gray-600">Designation:</p>
                  <p className="font-semibold text-gray-800">{formData.designation}</p>
                </div>
              </div>

              {/* Salary Details */}
              <div className="grid grid-cols-2 gap-6 mb-6">
                {/* Earnings */}
                <div>
                  <h3 className="font-semibold text-lg mb-3 text-green-600 border-b pb-2">
                    Earnings
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Basic Salary:</span>
                      <span className="font-semibold text-gray-800">
                        ₹{formData.basicSalary.toFixed(2)}
                      </span>
                    </div>
                    {formData.hra > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">HRA:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.hra.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {formData.da > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">DA:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.da.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {formData.specialAllowance > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Special Allowance:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.specialAllowance.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-700">Total Earnings:</span>
                      <span className="font-bold text-green-600">
                        ₹{totalEarnings.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div>
                  <h3 className="font-semibold text-lg mb-3 text-red-600 border-b pb-2">
                    Deductions
                  </h3>
                  <div className="space-y-2 text-sm">
                    {formData.pf > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">PF:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.pf.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {formData.tax > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Tax:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.tax.toFixed(2)}
                        </span>
                      </div>
                    )}
                    {formData.otherDeductions > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Other Deductions:</span>
                        <span className="font-semibold text-gray-800">
                          ₹{formData.otherDeductions.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t pt-2 mt-2">
                      <span className="font-semibold text-gray-700">Total Deductions:</span>
                      <span className="font-bold text-red-600">
                        ₹{totalDeductions.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Salary */}
              <div className="bg-indigo-50 rounded-lg p-4 mb-6">
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold text-gray-700">Net Salary:</span>
                  <span className="text-2xl font-bold text-indigo-600">
                    ₹{netSalary.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Footer */}
              <div className="text-center text-xs text-gray-500 border-t pt-4">
                <p>This is a computer-generated payslip and does not require a signature.</p>
                <p className="mt-1">Generated on: {new Date().toLocaleDateString()}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              <button
                onClick={() => window.print()}
                className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200"
              >
                Print
              </button>
              <button
                onClick={handleExportPDF}
                disabled={isExporting}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 disabled:opacity-50"
              >
                {isExporting ? 'Exporting...' : 'Export PDF'}
              </button>
              <button
                onClick={handleSavePayslip}
                className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200"
              >
                Save
              </button>
              <button
                onClick={handleSendEmail}
                disabled={!formData.email || emailStatus === 'Sending...'}
                className="bg-orange-600 hover:bg-orange-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200 disabled:opacity-50"
              >
                {emailStatus || 'Email'}
              </button>
              <button
                onClick={handleReset}
                className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-2 px-6 rounded-lg transition-colors duration-200"
              >
                New Payslip
              </button>
            </div>

            {emailStatus && (
              <p className={`text-center mt-4 ${emailStatus.includes('success') ? 'text-green-600' : 'text-red-600'}`}>
                {emailStatus}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
