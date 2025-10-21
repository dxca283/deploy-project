export const emailTemplates = {
  resetPassword: {
    generateSubject: ({ userName }) => `Đặt lại mật khẩu cho ${userName}`,
    generateBody: ({ userName, resetLink, expiresAt }) => `
      <h3>Xin chào ${userName},</h3>
      <p>Bạn đã yêu cầu đặt lại mật khẩu.</p>
      <p>Hãy nhấn vào link bên dưới để đặt lại mật khẩu (link chỉ có hiệu lực đến <b>${expiresAt}</b>):</p>
      <p>
  <a href="${resetLink}" target="_blank" rel="noopener noreferrer">
    Nhấn vào đây để đặt lại mật khẩu
  </a>
</p>

      <p>Nếu bạn không yêu cầu, vui lòng bỏ qua email này.</p>
    `,
  },
   verifyAccount: {
    generateSubject: ({ userName }) => `Xác thực tài khoản cho ${userName}`,
    generateBody: ({ userName, verifyLink, expiresAt }) => `
      <h3>Xin chào ${userName},</h3>
      <p>Cảm ơn bạn đã đăng ký tài khoản.</p>
      <p>Vui lòng nhấn vào nút bên dưới để xác thực email của bạn:</p>
      <a href="${verifyLink}" style="display:inline-block;padding:10px 20px;background:#4CAF50;color:white;text-decoration:none;border-radius:5px;">Xác thực tài khoản</a>
      <p>Liên kết này sẽ hết hạn vào ${expiresAt}.</p>
      <p>Nếu bạn không đăng ký, hãy bỏ qua email này.</p>
    `,
  },
  orderSuccess: {
  generateSubject: ({ userName, orderId }) =>
    `Xác nhận đơn hàng #${orderId} của ${userName}`,
  generateBody: ({ userName, orderId, orderDate, itemsHtml, total }) => `
    <h3>Xin chào ${userName},</h3>
    <p>Cảm ơn bạn đã mua sắm tại Nike Store.</p>
    <p>Đơn hàng <strong>#${orderId}</strong> đã được thanh toán thành công lúc ${orderDate}.</p>
    <p><strong>Chi tiết đơn hàng:</strong><br>${itemsHtml}</p>
    <p><strong>Tổng cộng:</strong> ${total} VND</p>
    <p>Chúng tôi sẽ sớm giao hàng cho bạn.</p>
  `,
}

};
