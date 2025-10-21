import {
  PAYPAL_CLIENT,
  PAYPAL_SECRET,
  PAYPAL_API,
  API_URL,
  // PAYMENT_CURRENCY,
} from "../config/env.js";

// --- Lấy access token từ PayPal ---
const getAccessToken = async () => {
  const auth = Buffer.from(`${PAYPAL_CLIENT}:${PAYPAL_SECRET}`).toString(
    "base64"
  );

  const res = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal auth failed: ${errText}`);
  }

  const data = await res.json();
  return data.access_token;
};

// --- Single Order ---
export const paypalCreateOrder = async ({
  amount,
  currency = "USD",
  dbOrderId,
  shippingAddress,
}) => {
  const accessToken = await getAccessToken();

  const res = await fetch(`${PAYPAL_API}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: { currency_code: currency, value: String(amount) },
          shipping: {
            
            name: {
              full_name: shippingAddress.name
            },
            address: {
              address_line_1: shippingAddress.address_line_1 || "N/A",
              address_line_2: shippingAddress.address_line_2 || "",
              admin_area_2: shippingAddress.admin_area_2 || "Hanoi",
              admin_area_1: shippingAddress.admin_area_1 || "HN",
              postal_code: shippingAddress.postal_code || "100000",
              country_code: shippingAddress.country_code || "VN",
            },
          },
        },
      ],
      application_context: {
        brand_name: "Nike Store",
        landing_page: "LOGIN",
        user_action: "PAY_NOW",
        return_url: `${API_URL}/payment/success?db_order_id=${dbOrderId}`,
        cancel_url: `${API_URL}/payment/cancel?db_order_id=${dbOrderId}`,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Paypal create order failed: ${errText}`);
  }

  return res.json();
};

export async function paypalCaptureOrder(paypalOrderId) {
  const accessToken = await getAccessToken();

  const res = await fetch(
    `${PAYPAL_API}/v2/checkout/orders/${paypalOrderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal capture order failed: ${errText}`);
  }

  return res.json();
}

/*

// --- Multi Order Session ---
export const paypalCreateSessionOrder = async ({ totalAmount, sessionId }) => {
  const accessToken = await getAccessToken();

  const res = await fetch(`${PAYPAL_API}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        { amount: { currency_code: PAYMENT_CURRENCY, value: String(totalAmount) } },
      ],
      application_context: {
        brand_name: "Nike Store",
        landing_page: "LOGIN",
        user_action: "PAY_NOW",
        // Sử dụng {id} thật từ PayPal trong URL
        return_url: `http://localhost:5173/payment/success?session_id=${sessionId}`,
        cancel_url: `http://localhost:5173/payment/cancel?session_id=${sessionId}`,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal create session order failed: ${errText}`);
  }

  const ppOrder = await res.json();

  // Trả về ppOrder đầy đủ, frontend/DB sẽ lấy ppOrder.id để điền vào query string
  return ppOrder;
};

export const paypalCaptureSessionOrder = async (paypalOrderId) => {
  const accessToken = await getAccessToken();

  const res = await fetch(`${PAYPAL_API}/v2/checkout/orders/${paypalOrderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`PayPal capture session order failed: ${errText}`);
  }

  return res.json();
};
*/
