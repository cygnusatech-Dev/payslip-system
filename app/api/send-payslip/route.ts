import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { payslipData, totals } = await request.json();

    // In a production environment, you would integrate with an email service here
    // Examples: Resend, SendGrid, Nodemailer, etc.

    // For demonstration, we'll just log the data
    console.log('Sending payslip email to:', payslipData.email);
    console.log('Payslip Data:', payslipData);
    console.log('Totals:', totals);

    // Simulate email sending
    const emailContent = `
Dear ${payslipData.employeeName},

Please find your salary slip for ${payslipData.month} ${payslipData.year} below:

Employee Details:
- Employee ID: ${payslipData.employeeId}
- Department: ${payslipData.department}
- Designation: ${payslipData.designation}

Earnings:
- Basic Salary: ₹${payslipData.basicSalary.toFixed(2)}
- HRA: ₹${payslipData.hra.toFixed(2)}
- DA: ₹${payslipData.da.toFixed(2)}
- Special Allowance: ₹${payslipData.specialAllowance.toFixed(2)}
Total Earnings: ₹${totals.totalEarnings.toFixed(2)}

Deductions:
- PF: ₹${payslipData.pf.toFixed(2)}
- Tax: ₹${payslipData.tax.toFixed(2)}
- Other Deductions: ₹${payslipData.otherDeductions.toFixed(2)}
Total Deductions: ₹${totals.totalDeductions.toFixed(2)}

Net Salary: ₹${totals.netSalary.toFixed(2)}

Best regards,
CYGNUSA Technologies
    `;

    console.log('Email Content:', emailContent);

    // TODO: Integrate with actual email service
    // Example with Resend:
    // const resend = new Resend(process.env.RESEND_API_KEY);
    // await resend.emails.send({
    //   from: 'payroll@cygnusa.com',
    //   to: payslipData.email,
    //   subject: `Payslip for ${payslipData.month} ${payslipData.year}`,
    //   text: emailContent,
    // });

    // For now, return success (in production, only return success if email actually sends)
    return NextResponse.json(
      {
        success: true,
        message: 'Email functionality is ready. To enable actual email sending, integrate with an email service provider (Resend, SendGrid, etc.) in the API route.'
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error sending email:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to send email' },
      { status: 500 }
    );
  }
}
