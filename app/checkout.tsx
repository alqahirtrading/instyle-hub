import { AddressCard } from "@/components/AddressCard";
import GuestCheckoutModal from "@/components/GuestCheckoutModal";
import LocationUnavailableModal from "@/components/LocationUnavailableModal";
import BackButton from "@/components/ui/BackButton";
import CustomButton from "@/components/ui/CustomButton";
import { RAZORPAY_KEY_ID } from "@/constants/ApiUtills";
import { Colors } from "@/constants/Colors";
import {
  formatCurrency,
  sendOneSignalNotification,
} from "@/constants/functions";
import { heightToDp, widthToDp } from "@/constants/Responsive";
import { useCart } from "@/hooks/useCart";
import { useCodAvailability } from "@/hooks/useCodAvailability";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useDeliveryFee } from "@/hooks/useDeliveryFee";
import { usePlatformFee } from "@/hooks/usePlatformFee";
import { usePromoCode } from "@/hooks/usePromoCode";
import { useUrgentDelivery } from "@/hooks/useUrgentDelivery";
import { useUserProfile } from "@/hooks/useUserProfile";
import Constants from "expo-constants";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import RazorpayCheckout from "react-native-razorpay";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createOrder,
  deleteUserAddress,
  fetchUserAddresses,
  updateOrderPayment,
} from "../src/actions/ordersActions";
import {
  extractPincodeFromText,
  googlePlacesService,
} from "../src/services/googlePlaces";
import { razorpayService } from "../src/services/razorpayService";
import { useAppDispatch, useAppSelector } from "../src/store/hooks";
import { resolveAddressPincode } from "../src/utils/deliveryPincode";
import {
  clearPendingCheckoutOrder,
  getPendingCheckoutOrder,
  savePendingCheckoutOrder,
} from "../src/utils/pendingPaidOrder";
import {
  clearPendingPromoCode,
  getPendingPromoCode,
} from "../src/utils/pendingPromoCode";

interface CheckoutScreenProps {
  navigation: any;
}

export default function CheckoutScreen({ navigation }: CheckoutScreenProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? "light"];
  const dispatch = useAppDispatch();
  const { userProfile, isAuthenticated, isGuest: authIsGuest, user } =
    useUserProfile();
  const {
    items: cartItems,
    clearAllItems,
    total,
    subtotal,
    isGuest,
    lockedUrgentDeliveryId,
  } = useCart();

  const hasRealSession = Boolean(
    isAuthenticated && user?.id && user.id !== "guest" && !authIsGuest && !isGuest,
  );

  // Memoize isCustomer calculation to prevent recalculation on every render
  const isCustomer = useMemo(
    () =>
      userProfile?.user_type === "customer" || userProfile?.is_client === true,
    [userProfile?.user_type, userProfile?.is_client],
  );
  const {
    code: promoCode,
    isValid: isPromoValid,
    isLoading: isPromoLoading,
    error: promoError,
    promoCode: promoCodeData,
    discountAmount,
    discountBreakdown,
    validatePromoCode,
    updateDiscountBreakdown,
    applyPromoCode,
    removePromoCode,
    setPromoCode,
  } = usePromoCode();
  const isPromoUsageLimitReached =
    promoError?.toLowerCase().includes("usage limit") ?? false;
  const insets = useSafeAreaInsets();

  // Get addresses and orders from Redux store
  const { addresses, loading, error } = useAppSelector((state) => state.orders);

  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    "cash_on_delivery" | "card" | null
  >("cash_on_delivery");
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [showDeliveryUnavailableModal, setShowDeliveryUnavailableModal] =
    useState(false);
  const [dismissedUndeliverableAddressId, setDismissedUndeliverableAddressId] =
    useState<string | null>(null);
  const [isUrgentDeliverySelected, setIsUrgentDeliverySelected] =
    useState(false);
  const [showGuestCheckoutModal, setShowGuestCheckoutModal] = useState(false);
  const [geocodedDeliveryPincode, setGeocodedDeliveryPincode] = useState<
    string | null
  >(null);
  const [isResolvingDeliveryPincode, setIsResolvingDeliveryPincode] =
    useState(false);
  const pendingPromoAttemptedRef = useRef(false);

  // Guests / signed-out users cannot checkout — show login modal
  useEffect(() => {
    if (!hasRealSession) {
      setShowGuestCheckoutModal(true);
    }
  }, [hasRealSession]);

  // Fetch addresses on component mount
  useEffect(() => {
    if (userProfile && hasRealSession) {
      dispatch(fetchUserAddresses());
    }
  }, [dispatch, userProfile, hasRealSession]);

  // Set default address if available
  useEffect(() => {
    if (addresses.length > 0 && !selectedAddress) {
      const defaultAddress = addresses.find((addr) => addr.is_default);
      setSelectedAddress(defaultAddress?.id || addresses[0].id);
    }
  }, [addresses, selectedAddress]);

  useEffect(() => {
    if (pendingPromoAttemptedRef.current || subtotal <= 0) {
      return;
    }

    let cancelled = false;

    const applyPendingPromo = async () => {
      const pending = await getPendingPromoCode();
      if (!pending || cancelled) {
        return;
      }

      pendingPromoAttemptedRef.current = true;
      setPromoCode(pending);
      await validatePromoCode(pending, subtotal);
    };

    applyPendingPromo();

    return () => {
      cancelled = true;
    };
  }, [subtotal, setPromoCode, validatePromoCode]);

  useEffect(() => {
    if (isPromoValid && promoCodeData) {
      clearPendingPromoCode();
    }
  }, [isPromoValid, promoCodeData]);

  // Update selected address when addresses change (e.g., after deletion)
  useEffect(() => {
    if (addresses.length > 0) {
      // If current selected address no longer exists, select the default or first available
      const selectedAddressExists = addresses.find(
        (addr) => addr.id === selectedAddress,
      );
      if (!selectedAddressExists) {
        const defaultAddress = addresses.find((addr) => addr.is_default);
        setSelectedAddress(defaultAddress?.id || addresses[0].id);
      }
    } else {
      // No addresses available
      setSelectedAddress(null);
    }
  }, [addresses, selectedAddress]);

  // Memoize selected address details to prevent recalculation on every render
  const selectedAddressData = useMemo(() => {
    if (!selectedAddress) return undefined;
    return addresses.find((addr) => addr.id === selectedAddress);
  }, [addresses, selectedAddress]);

  const deliveryPincodeFromAddress = useMemo(
    () => resolveAddressPincode(selectedAddressData),
    [selectedAddressData],
  );

  // Backfill pincode from delivery coordinates when the saved address lacks one
  useEffect(() => {
    if (deliveryPincodeFromAddress) {
      setGeocodedDeliveryPincode(null);
      setIsResolvingDeliveryPincode(false);
      return;
    }

    if (
      !selectedAddressData?.latitude ||
      !selectedAddressData?.longitude
    ) {
      setGeocodedDeliveryPincode(null);
      setIsResolvingDeliveryPincode(false);
      return;
    }

    let cancelled = false;
    setIsResolvingDeliveryPincode(true);

    googlePlacesService
      .reverseGeocode(
        selectedAddressData.latitude,
        selectedAddressData.longitude,
      )
      .then((result) => {
        if (cancelled) return;
        const resolved =
          result?.pincode?.trim() ||
          extractPincodeFromText(result?.address) ||
          extractPincodeFromText(selectedAddressData.full_address) ||
          null;
        setGeocodedDeliveryPincode(resolved);
      })
      .catch((error) => {
        console.warn("Failed to resolve delivery pincode:", error);
        if (!cancelled) {
          setGeocodedDeliveryPincode(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolvingDeliveryPincode(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    deliveryPincodeFromAddress,
    selectedAddressData?.id,
    selectedAddressData?.latitude,
    selectedAddressData?.longitude,
    selectedAddressData?.full_address,
  ]);

  const deliveryPincode =
    deliveryPincodeFromAddress || geocodedDeliveryPincode;

  // Check COD availability for selected address pincode
  const {
    isCodAllowed,
    isLoading: isCodLoading,
    error: codError,
  } = useCodAvailability(deliveryPincode);

  // If COD is unavailable for the selected pincode, default to card payment
  useEffect(() => {
    if (
      deliveryPincode &&
      !isCodLoading &&
      !isCodAllowed &&
      selectedPaymentMethod === "cash_on_delivery"
    ) {
      setSelectedPaymentMethod("card");
    }
  }, [
    deliveryPincode,
    isCodLoading,
    isCodAllowed,
    selectedPaymentMethod,
  ]);

  // Memoize the delivery location to prevent infinite re-renders
  const deliveryLocation = useMemo(() => {
    if (
      selectedAddressData &&
      selectedAddressData.latitude &&
      selectedAddressData.longitude
    ) {
      return {
        latitude: selectedAddressData.latitude,
        longitude: selectedAddressData.longitude,
        address: selectedAddressData.full_address,
      };
    }
    return undefined;
  }, [
    selectedAddressData?.id,
    selectedAddressData?.latitude,
    selectedAddressData?.longitude,
    selectedAddressData?.full_address,
  ]);

  // Calculate delivery fee based on selected address
  const {
    deliveryFee,
    isFreeShipping,
    distanceKm,
    zone,
    message,
    requiresAdminApproval,
    isLoading: deliveryLoading,
    error: deliveryError,
  } = useDeliveryFee(subtotal, deliveryLocation);

  // Fetch platform fee
  const { platformFee: platformFeeData, isLoading: platformFeeLoading } =
    usePlatformFee();

  // Check urgent delivery eligibility (prefer locked plan when set)
  const urgentDeliveryEligibility = useUrgentDelivery(
    cartItems,
    deliveryPincode,
    lockedUrgentDeliveryId,
  );

  // Auto-select urgent delivery when cart qualifies; clear when it doesn't
  useEffect(() => {
    if (urgentDeliveryEligibility.isEligible) {
      setIsUrgentDeliverySelected(true);
    } else {
      setIsUrgentDeliverySelected(false);
    }
  }, [urgentDeliveryEligibility.isEligible]);

  // Selected address is outside delivery radius / not deliverable
  const isAddressUndeliverable = Boolean(
    selectedAddressData && !deliveryLoading && requiresAdminApproval,
  );

  useEffect(() => {
    if (!isAddressUndeliverable || !selectedAddress) {
      setShowDeliveryUnavailableModal(false);
      return;
    }

    if (dismissedUndeliverableAddressId === selectedAddress) {
      setShowDeliveryUnavailableModal(false);
      return;
    }

    setShowDeliveryUnavailableModal(true);
  }, [
    dismissedUndeliverableAddressId,
    isAddressUndeliverable,
    selectedAddress,
  ]);

  // Update promo code discount breakdown when delivery fee changes
  useEffect(() => {
    if (promoCodeData && !requiresAdminApproval) {
      updateDiscountBreakdown(subtotal, deliveryFee);
    }
  }, [
    promoCodeData,
    subtotal,
    deliveryFee,
    requiresAdminApproval,
    updateDiscountBreakdown,
  ]);

  // Calculate order summary with promo code discounts and urgent delivery
  const orderSummary = useMemo(() => {
    const baseDeliveryFee = requiresAdminApproval ? 0 : deliveryFee;
    const promoDiscount = discountBreakdown?.discountAmount || 0;
    const promoDeliveryDiscount = discountBreakdown?.deliveryDiscount || 0;
    const promoSubtotalDiscount = discountBreakdown?.subtotalDiscount || 0;

    // Add urgent delivery fee if selected
    const urgentDeliveryFee =
      isUrgentDeliverySelected && urgentDeliveryEligibility.isEligible
        ? urgentDeliveryEligibility.price
        : 0;

    if (__DEV__) {
      console.log("💰 [ORDER_SUMMARY] Calculation details:", {
        baseDeliveryFee,
        urgentDeliveryFee,
        promoDiscount,
        promoDeliveryDiscount,
        promoSubtotalDiscount,
        discountBreakdown,
      });
    }

    // Calculate final delivery fee (considering free delivery promo and urgent delivery)
    const finalDeliveryFee = Math.max(
      0,
      baseDeliveryFee + urgentDeliveryFee - promoDeliveryDiscount,
    );

    // Calculate final subtotal (considering subtotal discount)
    const finalSubtotal = Math.max(0, subtotal - promoSubtotalDiscount);

    // Calculate platform fee
    const calculatePlatformFee = () => {
      if (!platformFeeData || !platformFeeData.is_active) return 0;

      if (platformFeeData.fee_type === "percentage") {
        const totalBeforeFee = finalSubtotal + finalDeliveryFee;
        return (totalBeforeFee * platformFeeData.fee_amount) / 100;
      } else if (platformFeeData.fee_type === "fixed") {
        return platformFeeData.fee_amount;
      }
      return 0;
    };

    const platformFee = calculatePlatformFee();

    // Calculate total
    const total = finalSubtotal + finalDeliveryFee + platformFee;

    if (__DEV__) {
      console.log("💰 [ORDER_SUMMARY] Final calculations:", {
        finalDeliveryFee,
        finalSubtotal,
        platformFee,
        total,
        urgentDeliveryFee,
      });
    }

    return {
      subtotal: finalSubtotal,
      /** Combined delivery amount charged (base + urgent − promo). */
      deliveryFee: finalDeliveryFee,
      /** Normal delivery only (before urgent), after promo delivery discount. */
      baseDeliveryFee: Math.max(0, baseDeliveryFee - promoDeliveryDiscount),
      urgentDeliveryFee,
      platformFee,
      discount: promoDiscount,
      subtotalDiscount: promoSubtotalDiscount,
      deliveryDiscount: promoDeliveryDiscount,
      isFreeDelivery: discountBreakdown?.isFreeDelivery || false,
      total,
    };
  }, [
    subtotal,
    deliveryFee,
    requiresAdminApproval,
    discountBreakdown,
    isUrgentDeliverySelected,
    urgentDeliveryEligibility.isEligible,
    urgentDeliveryEligibility.price,
    platformFeeData,
  ]);

  const handlePlaceOrder = useCallback(async () => {
    if (!hasRealSession) {
      setShowGuestCheckoutModal(true);
      return;
    }

    if (__DEV__) {
      console.log("🚀 [CHECKOUT] ====== BUTTON PRESSED ======");
      console.log("🚀 [CHECKOUT] handlePlaceOrder function called!");

      console.log("🚀 [CHECKOUT] Current state:", {
        selectedAddress,
        selectedPaymentMethod,
        cartItemsLength: cartItems,
        isPlacingOrder,
        isProcessingPayment,
      });
    }

    const pendingCheckout = await getPendingCheckoutOrder().catch(() => null);
    const canRetryPayment = Boolean(
      pendingCheckout?.type === "awaiting_payment" && pendingCheckout.dbOrderId,
    );
    const canRecoverPaidOrder = Boolean(
      pendingCheckout?.type === "paid_unlinked" &&
        pendingCheckout.razorpay_payment_id,
    );
    const canSkipCartGuards = canRetryPayment || canRecoverPaidOrder;
    // Force card path when completing an order that is waiting for Razorpay
    const effectivePaymentMethod = canRetryPayment
      ? "card"
      : selectedPaymentMethod;

    // Validate required fields (skip when retrying / recovering a paid orphan)
    if (!selectedAddress && !canSkipCartGuards) {
      if (__DEV__) {
        console.log("❌ [CHECKOUT] No selected address");
      }
      Alert.alert("Error", "Please select a delivery address");
      return;
    }

    if (!selectedPaymentMethod && !canSkipCartGuards) {
      if (__DEV__) {
        console.log("❌ [CHECKOUT] No selected payment method");
      }
      Alert.alert("Error", "Please select a payment method");
      return;
    }

    // Validate COD selection if COD is not allowed for this pincode
    if (
      !canSkipCartGuards &&
      selectedPaymentMethod === "cash_on_delivery" &&
      deliveryPincode &&
      !isCodAllowed &&
      !isCodLoading
    ) {
      if (__DEV__) {
        console.log("❌ [CHECKOUT] COD not allowed for this pincode");
      }
      Alert.alert(
        "COD Not Available",
        "Cash on Delivery is not available for this pincode. Please select a different payment method.",
        [{ text: "OK" }],
      );
      return;
    }

    if (cartItems.length === 0 && !canSkipCartGuards) {
      if (__DEV__) {
        console.log("❌ [CHECKOUT] Cart is empty");
      }
      Alert.alert("Error", "Your cart is empty");
      return;
    }

    // Check if international shipping approval is required or delivery is not available
    if (requiresAdminApproval && !canSkipCartGuards) {
      if (__DEV__) {
        console.log(
          "❌ [CHECKOUT] Delivery approval required or not available",
        );
      }
      setShowDeliveryUnavailableModal(true);
      return;
    }

    if (__DEV__) {
      console.log(
        "✅ [CHECKOUT] All validations passed, proceeding with order creation",
      );
    }

    // Validate promo code usage limit before placing order
    if (isPromoValid && promoCodeData) {
      if (__DEV__) {
        console.log(
          "🔍 [CHECKOUT] Validating promo code usage before order placement",
        );
      }

      // Re-validate the promo code to check current usage count
      await validatePromoCode(promoCode, subtotal);
      if (__DEV__) {
        console.log(
          "✅ [CHECKOUT] Promo code is still valid for order placement",
        );
      }
    }

    // Collect all unique merchant IDs from cart items
    const merchantIds: string[] = [
      ...new Set(
        cartItems
          .map((item) => item.product.user_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ]; // Filter out any null/undefined values and ensure type safety

    // Prepare base order data
    const baseOrderData = {
      payment_method: selectedPaymentMethod,
      subtotal: orderSummary.subtotal,
      delivery_fee: orderSummary.deliveryFee,
      discount: orderSummary.discount,
      total_amount: orderSummary.total,
      platform_fee:
        orderSummary.platformFee > 0 ? orderSummary.platformFee : undefined,
      merchant_ids: merchantIds, // Array of all merchant IDs with items in this order
      // Price breakdown fields
      base_delivery_fee: requiresAdminApproval ? 0 : deliveryFee,
      urgent_delivery_fee: orderSummary.urgentDeliveryFee,
      promo_discount: orderSummary.subtotalDiscount, // Discount on subtotal only
      promo_delivery_discount: orderSummary.deliveryDiscount, // Discount on delivery fee
      delivery_address_id: selectedAddress!,
      // Address snapshot fields (store address at time of order creation)
      delivery_address_name: selectedAddressData?.name || undefined,
      delivery_address_full: selectedAddressData?.full_address || undefined,
      delivery_address_phone: selectedAddressData?.phone || undefined,
      delivery_address_pincode: deliveryPincode || undefined,
      delivery_address_latitude: selectedAddressData?.latitude || undefined,
      delivery_address_longitude: selectedAddressData?.longitude || undefined,
      notes:
        [
          promoCodeData
            ? `Promo code applied: ${promoCodeData.code} (${promoCodeData.title})`
            : null,
          isUrgentDeliverySelected && urgentDeliveryEligibility.isEligible
            ? `Urgent delivery selected: ${
                urgentDeliveryEligibility.urgentDelivery?.title ||
                "Urgent Delivery"
              }`
            : null,
        ]
          .filter(Boolean)
          .join(" | ") || undefined,
      promo_code_id: promoCodeData?.id,
      order_items: cartItems.map((item) => {
        // Store both prices from products table:
        // product_price = price from products table
        // admin_price = admin_price from products table
        const productPrice = item.product.price; // Regular price from products table
        const adminPrice =
          item.product.admin_price !== null &&
          item.product.admin_price !== undefined
            ? item.product.admin_price
            : null; // Store null if admin_price is not set (don't fallback to price)

        return {
          product_id: item.product.id,
          product_name: item.product.name,
          product_price: productPrice,
          admin_price: adminPrice ?? null,
          quantity: item.quantity,
          total_price: productPrice * item.quantity,
          total_price_admin: adminPrice ? adminPrice * item.quantity : null,
          selected_size: item.selectedSize || null,
          selected_color: item.selectedColor || null,
          selected_variant: item.selectedVariant || null,
        };
      }),
    };

    try {
      setIsPlacingOrder(true);

      type CreatedOrderRef = {
        id: string;
        order_id?: string | null;
        order_number?: string | null;
        total_amount?: number;
      };

      let createdOrder: CreatedOrderRef | null = null;
      let razorpayPaymentData: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature?: string;
      } | null = null;

      // ---------- 1) Ensure DB order exists FIRST ----------
      if (canRetryPayment && pendingCheckout?.type === "awaiting_payment") {
        createdOrder = {
          id: pendingCheckout.dbOrderId,
          order_id: pendingCheckout.orderDisplayId,
          total_amount: pendingCheckout.totalAmount,
        };
        if (__DEV__) {
          console.log(
            "♻️ [CHECKOUT] Retrying payment for existing order:",
            createdOrder.id,
          );
        }
      } else if (
        pendingCheckout?.type === "paid_unlinked" &&
        pendingCheckout.razorpay_payment_id
      ) {
        // Legacy recovery: payment already succeeded under old pay-first flow
        razorpayPaymentData = {
          razorpay_order_id: pendingCheckout.razorpay_order_id,
          razorpay_payment_id: pendingCheckout.razorpay_payment_id,
          razorpay_signature: pendingCheckout.razorpay_signature,
        };
        const recoveryOrderData = {
          ...(pendingCheckout.orderData as typeof baseOrderData),
          ...razorpayPaymentData,
        };
        const recoveryResult = await dispatch(createOrder(recoveryOrderData as any));
        if (!createOrder.fulfilled.match(recoveryResult)) {
          throw new Error(
            typeof recoveryResult.payload === "string"
              ? recoveryResult.payload
              : "Failed to save paid order. Please try again.",
          );
        }
        createdOrder = recoveryResult.payload as CreatedOrderRef;
      } else {
        // Create order before charging (card starts as payment_status=pending)
        if (__DEV__) {
          console.log("🔄 [CHECKOUT] Creating order before payment...");
        }
        const createResult = await dispatch(createOrder(baseOrderData as any));
        if (!createOrder.fulfilled.match(createResult)) {
          throw new Error(
            typeof createResult.payload === "string"
              ? createResult.payload
              : "Failed to place order. Please try again.",
          );
        }
        createdOrder = createResult.payload as CreatedOrderRef;
        if (__DEV__) {
          console.log("✅ [CHECKOUT] Order created:", createdOrder.id);
        }
      }

      if (!createdOrder?.id) {
        throw new Error("Order was not created. Please try again.");
      }

      const finishSuccessfulCheckout = async (paymentId: string | null) => {
        await clearPendingCheckoutOrder().catch(() => {});

        try {
          const ownerToProduct: Record<string, string> = {};
          (cartItems || []).forEach((item) => {
            const ownerId = (item as any)?.product?.user_id;
            const productName = (item as any)?.product?.name;
            if (ownerId && productName && !ownerToProduct[ownerId]) {
              ownerToProduct[ownerId] = productName;
            }
          });
          let ownerIds = Object.keys(ownerToProduct);
          if (ownerIds.length === 0) {
            const fallbackOwnerId = (createdOrder as any)?.product_owner_id;
            const fallbackProductName = (cartItems?.[0] as any)?.product?.name;
            if (fallbackOwnerId && fallbackProductName) {
              ownerToProduct[fallbackOwnerId] = fallbackProductName;
              ownerIds = [fallbackOwnerId];
            }
          }
          if (ownerIds.length > 0) {
            await Promise.all(
              ownerIds.map((ownerId) =>
                sendOneSignalNotification({
                  externalUserId: ownerId,
                  notification: {
                    title: "New Order",
                    body: `${ownerToProduct[ownerId]} has been ordered`,
                    data: {
                      type: "order_created",
                      ownerId,
                      orderNumber:
                        createdOrder?.order_id || createdOrder?.order_number,
                    },
                  },
                }),
              ),
            );
          }
        } catch (notifyErr) {
          if (__DEV__) {
            console.log(
              "[CHECKOUT] Merchant notification failed (non-fatal)",
              notifyErr,
            );
          }
        }

        if (isPromoValid && promoCodeData) {
          await applyPromoCode();
        }

        clearAllItems();

        router.push({
          pathname: "/paymentSuccess",
          params: {
            paymentMethod: effectivePaymentMethod || selectedPaymentMethod,
            orderNumber:
              createdOrder?.order_id ||
              createdOrder?.order_number ||
              "N/A",
            orderId: createdOrder?.order_id || null,
            deliveryStatus: "assignment_pending",
            paymentId: paymentId,
            totalAmount: (
              createdOrder?.total_amount ?? orderSummary.total
            ).toString(),
            isUrgentDelivery: isUrgentDeliverySelected ? "true" : "false",
            urgentDeliveryTimeLabel: isUrgentDeliverySelected
              ? urgentDeliveryEligibility.urgentDelivery?.delivery_time_label ||
                ""
              : "",
          },
        });
      };

      // ---------- 2) COD: order is enough ----------
      if (effectivePaymentMethod === "cash_on_delivery") {
        await finishSuccessfulCheckout(null);
        return;
      }

      // ---------- 3) Card: charge Razorpay, then mark paid/failed ----------
      if (effectivePaymentMethod === "card") {
        // Legacy path already linked a paid Razorpay charge while creating the order
        if (razorpayPaymentData?.razorpay_payment_id) {
          await finishSuccessfulCheckout(razorpayPaymentData.razorpay_payment_id);
          return;
        }

        await savePendingCheckoutOrder({
          type: "awaiting_payment",
          dbOrderId: createdOrder.id,
          orderDisplayId:
            createdOrder.order_id || createdOrder.order_number || null,
          totalAmount: Number(createdOrder.total_amount ?? orderSummary.total),
          paymentMethod: "card",
          savedAt: new Date().toISOString(),
        }).catch(() => {});

        setIsProcessingPayment(true);

        try {
          const isExpoGo =
            String(Constants.executionEnvironment) === "expoClient";
          if (isExpoGo) {
            await dispatch(
              updateOrderPayment({
                orderId: createdOrder.id,
                paymentStatus: "failed",
              }),
            );
            Alert.alert(
              "Card payment not available",
              "Your order was created but card payment is not supported in Expo Go. Open the order and retry payment in a development build, or use Cash on Delivery for new orders.",
              [{ text: "OK" }],
            );
            return;
          }

          const receiptId =
            createdOrder.order_id ||
            createdOrder.order_number ||
            `receipt_${createdOrder.id}`;

          const razorpayOrder = await razorpayService.createRazorpayOrder(
            Number(createdOrder.total_amount ?? orderSummary.total),
            String(receiptId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) ||
              `ord_${Date.now()}`,
          );

          const contact = (userProfile?.phone || "919191919191").replace(
            /\D/g,
            "",
          );
          const contactWithCountry =
            contact.length <= 10 ? `91${contact}` : contact;

          const options = {
            description: `Payment for order ${receiptId}`,
            image:
              "https://zcfdficqeguqkkqvhxps.supabase.co/storage/v1/object/public/homepage-images/adaptive-icon.png",
            currency: "INR",
            key: RAZORPAY_KEY_ID,
            amount: razorpayService.convertToPaise(
              Number(createdOrder.total_amount ?? orderSummary.total),
            ),
            name: "InStyle Hub",
            order_id: razorpayOrder.id,
            prefill: {
              email: userProfile?.email || "customer@instylehub.com",
              contact: contactWithCountry,
              name: userProfile?.name || "Customer",
            },
            theme: { color: "#115740" },
          };

          const paymentResponse = await RazorpayCheckout.open(options);
          razorpayPaymentData = paymentResponse;

          const paidResult = await dispatch(
            updateOrderPayment({
              orderId: createdOrder.id,
              paymentStatus: "paid",
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
              payment_date: new Date().toISOString(),
            }),
          );

          if (!updateOrderPayment.fulfilled.match(paidResult)) {
            // Money was taken — keep retry path via awaiting_payment / paid update
            Alert.alert(
              "Payment received",
              "Payment succeeded but we could not update the order status yet. Tap Retry Payment to sync it — you will not be charged again if it already succeeded.",
              [
                {
                  text: "Retry Payment",
                  onPress: () => {
                    void handlePlaceOrder();
                  },
                },
                { text: "OK", style: "cancel" },
              ],
            );
            return;
          }

          await finishSuccessfulCheckout(paymentResponse.razorpay_payment_id);
        } catch (paymentError) {
          if (__DEV__) {
            console.error("❌ [CHECKOUT] Razorpay payment failed:", paymentError);
          }

          await dispatch(
            updateOrderPayment({
              orderId: createdOrder.id,
              paymentStatus: "failed",
            }),
          );

          let errorMessage = "Payment failed. Please try again.";
          if (paymentError instanceof Error) {
            if (paymentError.message.includes("cancelled")) {
              errorMessage = "Payment was cancelled.";
            } else if (paymentError.message.includes("Network error")) {
              errorMessage =
                "Network error. Please check your internet connection and try again.";
            } else {
              errorMessage = paymentError.message;
            }
          }
          const err = paymentError as { description?: string; code?: string };
          if (err?.description) {
            errorMessage = err.description;
          }

          Alert.alert(
            "Payment Failed",
            `Your order ${createdOrder.order_id || createdOrder.order_number || ""} was created, but payment did not go through.\n\n${errorMessage}`,
            [
              {
                text: "Retry Payment",
                onPress: () => {
                  void handlePlaceOrder();
                },
              },
              { text: "OK", style: "cancel" },
            ],
          );
        } finally {
          setIsProcessingPayment(false);
        }
      }
    } catch (error) {
      if (__DEV__) {
        console.error("Order creation error:", error);
      }
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to place order. Please try again.";
      Alert.alert("Error", errorMessage);
    } finally {
      setIsPlacingOrder(false);
      setIsProcessingPayment(false);
    }
  }, [
    selectedAddress,
    selectedPaymentMethod,
    cartItems,
    isPlacingOrder,
    isProcessingPayment,
    selectedAddressData,
    isCodAllowed,
    isCodLoading,
    requiresAdminApproval,
    isPromoValid,
    promoCodeData,
    promoCode,
    subtotal,
    validatePromoCode,
    orderSummary,
    isCustomer,
    userProfile,
    dispatch,
    clearAllItems,
    isUrgentDeliverySelected,
    urgentDeliveryEligibility.isEligible,
    urgentDeliveryEligibility.urgentDelivery,
    hasRealSession,
  ]);

  const handleAddAddress = useCallback(() => {
    router.push("/addNewAddress");
  }, []);

  const handleInternationalShippingSubmit = useCallback(
    async (request: {
      customerName: string;
      email: string;
      phone: string;
      address: string;
      orderValue: number;
      items: string[];
    }) => {
      try {
        // TODO: Implement API call to submit international shipping request
        if (__DEV__) {
          console.log("International shipping request:", request);
        }

        // For now, just log the request
        // In a real implementation, this would send the request to your backend
        // which would then notify the admin about the international shipping request
      } catch (error) {
        if (__DEV__) {
          console.error(
            "Failed to submit international shipping request:",
            error,
          );
        }
        throw error;
      }
    },
    [],
  );

  const handlePromoCodeValidation = async () => {
    console.log("🔘 [CHECKOUT] Apply button pressed for code:", promoCode);

    if (!promoCode || promoCode.trim() === "") {
      console.log("❌ [CHECKOUT] Empty promo code provided");
      Alert.alert("Error", "Please enter a promo code");
      return;
    }

    console.log("🚀 [CHECKOUT] Starting validation...");
    await validatePromoCode(promoCode, subtotal);
  };

  // Resume incomplete checkout: unpaid order awaiting Razorpay, or legacy paid orphan
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const pending = await getPendingCheckoutOrder().catch(() => null);
      if (cancelled || !pending) return;

      if (pending.type === "awaiting_payment") {
        Alert.alert(
          "Complete payment",
          `Order ${pending.orderDisplayId || ""} is saved but payment is not done yet.\n\nTap Retry Payment to pay with Razorpay.`,
          [
            {
              text: "Retry Payment",
              onPress: () => {
                void handlePlaceOrder();
              },
            },
            { text: "Later", style: "cancel" },
          ],
        );
        return;
      }

      if (pending.type === "paid_unlinked" && pending.razorpay_payment_id) {
        Alert.alert(
          "Complete your paid order",
          `We received your payment (${pending.razorpay_payment_id}) but the order was not fully saved.\n\nTap Complete Order to finish without paying again.`,
          [
            {
              text: "Complete Order",
              onPress: () => {
                void handlePlaceOrder();
              },
            },
            { text: "Later", style: "cancel" },
          ],
        );
      }
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show success message when promo code is applied
  useEffect(() => {
    if (isPromoValid && promoCodeData) {
      Alert.alert(
        "Promo Code Applied!",
        `${promoCodeData.title} has been applied successfully.`,
        [{ text: "OK" }],
      );
    }
  }, [isPromoValid, promoCodeData]);

  // Remove auto-validation - only validate on button press
  // This prevents constant validation attempts while typing

  // Debug: Monitor isPlacingOrder state changes
  useEffect(() => {
    if (__DEV__) {
      console.log("🔄 [DEBUG] isPlacingOrder state changed:", isPlacingOrder);
    }
  }, [isPlacingOrder]);

  const handleRemovePromoCode = useCallback(() => {
    removePromoCode();
    clearPendingPromoCode();
  }, [removePromoCode]);

  const handleDeleteAddress = useCallback(
    async (addressId: string) => {
      Alert.alert(
        "Delete Address",
        "Are you sure you want to delete this address? This action cannot be undone.",
        [
          {
            text: "Cancel",
            style: "cancel",
          },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              try {
                const result = await dispatch(deleteUserAddress(addressId));

                if (deleteUserAddress.fulfilled.match(result)) {
                  // If the deleted address was selected, clear the selection
                  if (selectedAddress === addressId) {
                    setSelectedAddress(null);
                  }

                  // Refresh addresses to get updated list
                  dispatch(fetchUserAddresses());

                  Alert.alert("Success", "Address deleted successfully");
                } else {
                  const errorMessage =
                    (result as any).payload || "Failed to delete address";
                  Alert.alert("Error", errorMessage);
                }
              } catch (error) {
                if (__DEV__) {
                  console.error("Error deleting address:", error);
                }
                Alert.alert(
                  "Error",
                  "Failed to delete address. Please try again.",
                );
              }
            },
          },
        ],
      );
    },
    [dispatch, selectedAddress],
  );

  // Check if user has addresses
  const hasAddresses = addresses.length > 0;

  // Memoize address selection handler to prevent creating new functions on every render
  const handleAddressSelect = useCallback((addressId: string) => {
    setSelectedAddress(addressId);
  }, []);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Checkout
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 100 + insets.bottom,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // removeClippedSubviews causes first-tap misses on Android after scroll
      >
        {/* Delivery Address Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
Delivery Address
          </Text>

          {hasAddresses ? (
            addresses.map((address) => (
              <AddressCard
                key={address.id}
                address={{
                  id: address.id,
                  name: address.name,
                  full_address: address.full_address,
                  is_default: address.is_default,
                }}
                isSelected={selectedAddress === address.id}
                onPress={() => handleAddressSelect(address.id)}
                onDelete={() => handleDeleteAddress(address.id)}
                showDeleteButton={true}
              />
            ))
          ) : (
            <View
              style={[
                styles.noAddressContainer,
                { borderColor: colors.lightGray },
              ]}
            >
              <Text
                style={[styles.noAddressText, { color: colors.secondaryText }]}
              >
                No delivery addresses found
              </Text>
            </View>
          )}

          <CustomButton
            title="+ Add New Address"
            variant="outline"
            size="medium"
            onPress={handleAddAddress}
            containerStyle={styles.addButton}
            textStyle={{ color: colors.primary }}
          />
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

        {/* Payment Method Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Payment Method
          </Text>

          {/* COD Payment Option */}
          <TouchableOpacity
            style={[
              styles.paymentOption,
              {
                borderColor:
                  selectedPaymentMethod === "cash_on_delivery" &&
                  (isCodAllowed || !deliveryPincode || isCodLoading)
                    ? colors.primary
                    : colors.lightGray,
              },
              !isCodAllowed &&
                deliveryPincode &&
                !isCodLoading && {
                  opacity: 0.5,
                },
            ]}
            onPress={() => {
              if (
                isCodAllowed ||
                !deliveryPincode ||
                isCodLoading
              ) {
                setSelectedPaymentMethod("cash_on_delivery");
              } else {
                Alert.alert(
                  "COD Not Available",
                  "Cash on Delivery is not available for this pincode. Please use card payment instead.",
                );
              }
            }}
            disabled={
              !isCodAllowed && !!deliveryPincode && !isCodLoading
            }
            delayPressIn={0}
            activeOpacity={0.85}
          >
            <View style={styles.paymentOptionContent}>
              <Text
                style={[
                  styles.paymentOptionTitle,
                  { color: colors.text },
                  !isCodAllowed &&
                    deliveryPincode &&
                    !isCodLoading && {
                      color: colors.secondaryText,
                    },
                ]}
              >
                Cash on Delivery
              </Text>
              <Text
                style={[
                  styles.paymentOptionDescription,
                  { color: colors.secondaryText },
                ]}
              >
                {isCodLoading && deliveryPincode
                  ? "Checking availability..."
                  : !isCodAllowed && deliveryPincode
                    ? "Not available for this pincode"
                    : "Pay when you receive your order"}
              </Text>
            </View>
            <View
              style={[
                styles.radioIndicator,
                {
                  borderColor:
                    selectedPaymentMethod === "cash_on_delivery" &&
                    (isCodAllowed || !deliveryPincode || isCodLoading)
                      ? colors.primary
                      : colors.secondaryText,
                  backgroundColor:
                    selectedPaymentMethod === "cash_on_delivery" &&
                    (isCodAllowed || !deliveryPincode || isCodLoading)
                      ? colors.primary
                      : "transparent",
                },
              ]}
            />
          </TouchableOpacity>

          {/* Card Payment Option */}
          <TouchableOpacity
            style={[
              styles.paymentOption,
              {
                borderColor:
                  selectedPaymentMethod === "card"
                    ? colors.primary
                    : colors.lightGray,
              },
            ]}
            onPress={() => setSelectedPaymentMethod("card")}
            delayPressIn={0}
            activeOpacity={0.85}
          >
            <View style={styles.paymentOptionContent}>
              <Text style={[styles.paymentOptionTitle, { color: colors.text }]}>
                Pay with Card
              </Text>
              <Text
                style={[
                  styles.paymentOptionDescription,
                  { color: colors.secondaryText },
                ]}
              >
                Secure payment with credit/debit card
              </Text>
            </View>
            <View
              style={[
                styles.radioIndicator,
                {
                  borderColor:
                    selectedPaymentMethod === "card"
                      ? colors.primary
                      : colors.secondaryText,
                  backgroundColor:
                    selectedPaymentMethod === "card"
                      ? colors.primary
                      : "transparent",
                },
              ]}
            />
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

        {/* Urgent Delivery Section */}
        {selectedAddressData && urgentDeliveryEligibility.urgentDelivery && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Delivery Options
            </Text>
            <TouchableOpacity
              style={[
                styles.urgentDeliveryOption,
                {
                  borderColor: urgentDeliveryEligibility.isEligible
                    ? isUrgentDeliverySelected
                      ? colors.primary
                      : colors.lightGray
                    : colors.lightGray,
                  backgroundColor: colors.background,
                  opacity: urgentDeliveryEligibility.isEligible ? 1 : 0.7,
                },
              ]}
              disabled={
                !urgentDeliveryEligibility.isEligible ||
                isResolvingDeliveryPincode ||
                urgentDeliveryEligibility.loading
              }
              onPress={() =>
                setIsUrgentDeliverySelected(!isUrgentDeliverySelected)
              }
            >
              <View style={styles.urgentDeliveryContent}>
                <View style={styles.checkboxContainer}>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor:
                          urgentDeliveryEligibility.isEligible &&
                          isUrgentDeliverySelected
                            ? colors.primary
                            : "transparent",
                        borderColor:
                          urgentDeliveryEligibility.isEligible &&
                          isUrgentDeliverySelected
                            ? colors.primary
                            : colors.lightGray,
                      },
                    ]}
                  >
                    {urgentDeliveryEligibility.isEligible &&
                      isUrgentDeliverySelected && (
                        <Text style={styles.checkmark}>✓</Text>
                      )}
                  </View>
                </View>
                {urgentDeliveryEligibility.urgentDelivery?.image ? (
                  <Image
                    source={{
                      uri: urgentDeliveryEligibility.urgentDelivery.image,
                    }}
                    style={styles.urgentDeliveryImage}
                    contentFit="contain"
                  />
                ) : null}
                <View style={styles.urgentDeliveryInfo}>
                  <Text
                    style={[styles.urgentDeliveryTitle, { color: colors.text }]}
                  >
                    {urgentDeliveryEligibility.urgentDelivery?.title ||
                      "Urgent Delivery"}
                  </Text>
                  <Text
                    style={[
                      styles.urgentDeliveryDescription,
                      {
                        color: urgentDeliveryEligibility.isEligible
                          ? colors.secondaryText
                          : colors.error,
                      },
                    ]}
                  >
                    {isResolvingDeliveryPincode ||
                    (urgentDeliveryEligibility.loading && !deliveryPincode)
                      ? "Checking delivery area..."
                      : urgentDeliveryEligibility.isEligible
                        ? urgentDeliveryEligibility.urgentDelivery
                            ?.delivery_time_label
                          ? `Delivered in ${urgentDeliveryEligibility.urgentDelivery.delivery_time_label}`
                          : "Get your order delivered faster"
                        : !deliveryPincode
                          ? "Add a delivery address with pincode"
                          : "Area not in range"}
                  </Text>
                </View>
                {urgentDeliveryEligibility.isEligible ? (
                  <Text
                    style={[styles.urgentDeliveryPrice, { color: colors.text }]}
                  >
                    {formatCurrency(urgentDeliveryEligibility.price.toFixed(2))}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Divider */}
        {selectedAddressData && urgentDeliveryEligibility.urgentDelivery && (
          <View
            style={[styles.divider, { backgroundColor: colors.lightGray }]}
          />
        )}

        {/* Promo Code Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Promo Code
          </Text>

          {!isPromoValid ? (
            <View style={styles.promoCodeContainer}>
              <View
                style={[
                  styles.promoContainer,
                  {
                    borderColor: promoError ? colors.error : colors.lightGray,
                    backgroundColor: colors.background,
                  },
                ]}
              >
                <TextInput
                  style={[
                    styles.promoInput,
                    {
                      color: colors.text,
                      borderColor: "transparent",
                    },
                  ]}
                  placeholder="Enter promo code"
                  placeholderTextColor={colors.placeholderText}
                  value={promoCode}
                  onChangeText={setPromoCode}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!isPromoLoading}
                />
                <CustomButton
                  title={isPromoLoading ? "Validating..." : "Apply"}
                  variant="primary"
                  size="small"
                  containerStyle={styles.applyButton}
                  onPress={handlePromoCodeValidation}
                  disabled={
                    !promoCode || isPromoLoading || isPromoUsageLimitReached
                  }
                  loading={isPromoLoading}
                />
              </View>
              {promoError && (
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {promoError}
                </Text>
              )}
            </View>
          ) : (
            <View style={styles.appliedPromoContainer}>
              <View
                style={[
                  styles.appliedPromoCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <View style={styles.appliedPromoInfo}>
                  <Text
                    style={[styles.appliedPromoTitle, { color: colors.text }]}
                  >
                    {promoCodeData?.title}
                  </Text>
                  <Text
                    style={[styles.appliedPromoCode, { color: colors.primary }]}
                  >
                    {promoCodeData?.code}
                  </Text>
                  {promoCodeData?.description && (
                    <Text
                      style={[
                        styles.appliedPromoDescription,
                        { color: colors.secondaryText },
                      ]}
                    >
                      {promoCodeData.description}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.removePromoButton}
                  onPress={handleRemovePromoCode}
                >
                  <Text
                    style={[styles.removePromoText, { color: colors.error }]}
                  >
                    Remove
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.lightGray }]} />

        {/* Order Summary Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Order Summary
          </Text>
          {isPlacingOrder && (
            <View
              style={[
                styles.loadingOverlay,
                { backgroundColor: colors.background },
              ]}
            >
              <Text style={[styles.loadingText, { color: colors.primary }]}>
                Processing your order...
              </Text>
            </View>
          )}
          <View style={styles.summaryContainer}>
            {/* Total Products Price - Show original subtotal when promo code is applied */}
            {isPromoValid && orderSummary.discount > 0 && (
              <View style={styles.summaryRow}>
                <Text
                  style={[styles.summaryLabel, { color: colors.secondaryText }]}
                >
                  Total Products Price
                </Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {formatCurrency(subtotal.toFixed(2))}
                </Text>
              </View>
            )}

            {/* Discount Section - Show discount breakdown when promo code is applied */}
            {isPromoValid && orderSummary.discount > 0 && (
              <>
                {orderSummary.subtotalDiscount > 0 && (
                  <View style={styles.summaryRow}>
                    <Text
                      style={[
                        styles.summaryLabel,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Subtotal Discount ({promoCodeData?.code})
                    </Text>
                    <Text
                      style={[styles.summaryValue, { color: colors.accent }]}
                    >
                      -
                      {formatCurrency(orderSummary.subtotalDiscount.toFixed(2))}
                    </Text>
                  </View>
                )}
                {orderSummary.deliveryDiscount > 0 && (
                  <View style={styles.summaryRow}>
                    <Text
                      style={[
                        styles.summaryLabel,
                        { color: colors.secondaryText },
                      ]}
                    >
                      Delivery Discount ({promoCodeData?.code})
                    </Text>
                    <Text
                      style={[styles.summaryValue, { color: colors.accent }]}
                    >
                      -
                      {formatCurrency(orderSummary.deliveryDiscount.toFixed(2))}
                    </Text>
                  </View>
                )}
              </>
            )}

            {/* Subtotal - Show discounted subtotal (or original if no promo) */}
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, { color: colors.secondaryText }]}
              >
                Subtotal
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {formatCurrency(orderSummary.subtotal.toFixed(2))}
              </Text>
            </View>

            {/* Delivery Fee (normal / distance-based only) */}
            <View style={styles.summaryRow}>
              <Text
                style={[styles.summaryLabel, { color: colors.secondaryText }]}
              >
                Delivery Fee
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {requiresAdminApproval
                  ? "Price on request"
                  : orderSummary.isFreeDelivery
                    ? "Free delivery"
                    : isFreeShipping
                      ? "Free shipping"
                      : formatCurrency(orderSummary.baseDeliveryFee.toFixed(2))}
              </Text>
            </View>

            {/* Urgent Delivery Fee (shown separately when selected) */}
            {orderSummary.urgentDeliveryFee > 0 && (
              <View style={styles.summaryRow}>
                <Text
                  style={[styles.summaryLabel, { color: colors.secondaryText }]}
                >
                  {urgentDeliveryEligibility.urgentDelivery
                    ?.delivery_time_label
                    ? `Urgent Delivery (${urgentDeliveryEligibility.urgentDelivery.delivery_time_label})`
                    : "Urgent Delivery Fee"}
                </Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {formatCurrency(orderSummary.urgentDeliveryFee.toFixed(2))}
                </Text>
              </View>
            )}

            {/* Platform Fee */}
            {orderSummary.platformFee > 0 && (
              <View style={styles.summaryRow}>
                <Text
                  style={[styles.summaryLabel, { color: colors.secondaryText }]}
                >
                  Platform Fee
                </Text>
                <Text style={[styles.summaryValue, { color: colors.text }]}>
                  {formatCurrency(orderSummary.platformFee.toFixed(2))}
                </Text>
              </View>
            )}

            {/* Total */}
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={[styles.totalLabel, { color: colors.text }]}>
                Total
              </Text>
              <Text style={[styles.totalValue, { color: colors.text }]}>
                {requiresAdminApproval
                  ? "TBD"
                  : formatCurrency(orderSummary.total.toFixed(2))}
              </Text>
            </View>
          </View>
        </View>

        {/* COD Not Available Message - Show at end after location is selected */}
        {deliveryPincode && !isCodAllowed && !isCodLoading && (
          <View style={styles.section}>
            <View
              style={[
                styles.codUnavailableMessage,
                {
                  backgroundColor: colors.background,
                  borderColor: "#FF6B35",
                  borderLeftWidth: 4,
                },
              ]}
            >
              <Text
                style={[styles.codUnavailableTitle, { color: colors.darkText }]}
              >
                COD Not Available
              </Text>
              <Text
                style={[
                  styles.codUnavailableText,
                  { color: colors.secondaryText },
                ]}
              >
                Cash on Delivery is not available for this pincode. Please
                select card payment.
              </Text>
            </View>
          </View>
        )}

        {/* Delivery not available for selected address */}
        {isAddressUndeliverable && (
          <View style={styles.section}>
            <View
              style={[
                styles.codUnavailableMessage,
                {
                  backgroundColor: colors.background,
                  borderColor: "#FF6B35",
                  borderLeftWidth: 4,
                },
              ]}
            >
              <Text
                style={[styles.codUnavailableTitle, { color: colors.darkText }]}
              >
                Delivery Not Available
              </Text>
              <Text
                style={[
                  styles.codUnavailableText,
                  { color: colors.secondaryText },
                ]}
              >
                {message ||
                  "We do not deliver to this address. Please select a different delivery address."}
              </Text>
            </View>
          </View>
        )}

        {/* Delivery Information */}
        {/* {selectedAddressData && (message || deliveryError) && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Delivery Information
            </Text>
            {message && (
              <View style={styles.deliveryInfo}>
                <Text
                  style={[styles.deliveryMessage, { color: colors.primary }]}
                >
                  {message}
                </Text>
                <Text
                  style={[
                    styles.deliveryDetails,
                    { color: colors.secondaryText },
                  ]}
                >
                  Distance: {distanceKm}km • Zone: {zone}
                </Text>
              </View>
            )}

            {deliveryError && (
              <View style={styles.errorContainer}>
                <Text style={[styles.errorText, { color: colors.error }]}>
                  {deliveryError}
                </Text>
              </View>
            )}
          </View>
        )} */}

        {/* Delivery Person Assignment Information */}
        {/* <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Delivery Process
          </Text>
          <View
            style={[
              styles.deliveryProcessInfo,
              {
                backgroundColor: colors.background,
                borderColor: colors.lightGray,
              },
            ]}
          >
            <Text style={[styles.deliveryProcessTitle, { color: colors.text }]}>
              Delivery Person Assignment
            </Text>
            <Text
              style={[
                styles.deliveryProcessDescription,
                { color: colors.secondaryText },
              ]}
            >
              After placing your order, our admin team will assign a delivery
              person to your order. You will receive a notification with the
              delivery person's contact details once assigned.
            </Text>
            <View style={styles.deliveryProcessSteps}>
              <View style={styles.deliveryStep}>
                <View
                  style={[
                    styles.stepNumber,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={styles.stepNumberText}>1</Text>
                </View>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  Order placed and confirmed
                </Text>
              </View>
              <View style={styles.deliveryStep}>
                <View
                  style={[
                    styles.stepNumber,
                    { backgroundColor: colors.lightGray },
                  ]}
                >
                  <Text style={[styles.stepNumberText, { color: colors.text }]}>
                    2
                  </Text>
                </View>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  Delivery person assignment in progress
                </Text>
              </View>
              <View style={styles.deliveryStep}>
                <View
                  style={[
                    styles.stepNumber,
                    { backgroundColor: colors.lightGray },
                  ]}
                >
                  <Text style={[styles.stepNumberText, { color: colors.text }]}>
                    3
                  </Text>
                </View>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  Delivery person assigned with contact details
                </Text>
              </View>
            </View>
          </View>
        </View> */}
      </ScrollView>

      {/* Place Order Button */}
      <View style={[styles.bottomContainer, { paddingBottom: insets.bottom }]}>
        <CustomButton
          title={
            deliveryLoading
              ? "Calculating Delivery Fee..."
              : isAddressUndeliverable
                ? "Delivery Not Available"
                : isProcessingPayment
                  ? "Processing Payment..."
                  : isPlacingOrder
                    ? "Placing Order..."
                    : "Place Order"
          }
          variant="primary"
          size="small"
          containerStyle={styles.placeOrderButton}
          onPress={() => handlePlaceOrder()}
          loading={deliveryLoading || isPlacingOrder || isProcessingPayment}
          disabled={
            !selectedAddress ||
            !selectedPaymentMethod ||
            cartItems.length === 0 ||
            deliveryLoading ||
            isPlacingOrder ||
            isProcessingPayment ||
            isAddressUndeliverable
          }
        />
      </View>

      {/* Delivery unavailable for selected address */}
      <LocationUnavailableModal
        visible={showDeliveryUnavailableModal}
        onClose={() => {
          if (selectedAddress) {
            setDismissedUndeliverableAddressId(selectedAddress);
          }
          setShowDeliveryUnavailableModal(false);
        }}
        title="Delivery not available"
        message={
          message ||
          "We do not deliver to this address. Please select a different delivery address or go back to continue shopping."
        }
        continueText="Continue shopping"
      />
      <GuestCheckoutModal
        visible={showGuestCheckoutModal}
        onClose={() => {
          setShowGuestCheckoutModal(false);
          if (!hasRealSession) {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/(tabs)/cart");
            }
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(2),
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontSize: widthToDp(6),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  headerSpacer: {
    width: 44,
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: widthToDp(5),
  },
  section: {
    paddingVertical: heightToDp(3),
  },
  sectionTitle: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(2),
  },
  noAddressContainer: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 8,
    padding: widthToDp(4),
    alignItems: "center",
    marginBottom: heightToDp(2),
  },
  noAddressText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  paymentOption: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginBottom: heightToDp(2),
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  paymentOptionContent: {
    flex: 1,
  },
  paymentOptionTitle: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  paymentOptionDescription: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  radioIndicator: {
    width: widthToDp(5.5),
    height: widthToDp(5.5),
    borderRadius: widthToDp(2.75),
    borderWidth: 2,
  },
  addButton: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 8,
    padding: widthToDp(4),
    alignItems: "center",
  },
  divider: {
    height: 1,
    marginVertical: heightToDp(2),
  },
  promoCodeContainer: {
    gap: heightToDp(1),
  },
  promoContainer: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 8,
    // padding: widthToDp(4),
    paddingLeft: widthToDp(4),
    alignItems: "center",
  },
  promoInput: {
    flex: 1,
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
    paddingVertical: heightToDp(1),
  },
  applyButton: {
    paddingHorizontal: widthToDp(4),
    paddingVertical: heightToDp(1.5),
    borderRadius: 6,
  },
  appliedPromoContainer: {
    marginTop: heightToDp(1),
  },
  appliedPromoCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
  },
  appliedPromoInfo: {
    flex: 1,
  },
  appliedPromoTitle: {
    fontSize: widthToDp(3.8),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  appliedPromoCode: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  appliedPromoDescription: {
    fontSize: widthToDp(3),
    fontFamily: "Poppins",
  },
  removePromoButton: {
    paddingHorizontal: widthToDp(3),
    paddingVertical: heightToDp(1),
  },
  removePromoText: {
    fontSize: widthToDp(3.2),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  summaryContainer: {
    gap: heightToDp(2),
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  summaryValue: {
    fontSize: widthToDp(3.5),
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: heightToDp(2),
    marginTop: heightToDp(1),
  },
  totalLabel: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  totalValue: {
    fontSize: widthToDp(4.5),
    fontWeight: "700",
    fontFamily: "Poppins",
  },
  bottomContainer: {
    paddingHorizontal: widthToDp(5),
    paddingVertical: heightToDp(3),
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
  },
  placeOrderButton: {
    borderRadius: 8,
    alignItems: "center",
  },
  deliveryInfo: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "rgba(0, 0, 0, 0.05)",
    borderRadius: 8,
  },
  deliveryMessage: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 4,
  },
  deliveryDetails: {
    fontSize: 12,
    fontWeight: "400",
    fontFamily: "Poppins",
  },
  errorContainer: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "rgba(255, 0, 0, 0.1)",
    borderRadius: 8,
  },
  errorText: {
    fontSize: 14,
    fontWeight: "500",
    fontFamily: "Poppins",
  },
  deliveryProcessInfo: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
  },
  deliveryProcessTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: 8,
  },
  deliveryProcessDescription: {
    fontSize: 14,
    fontFamily: "Poppins",
    // lineHeight: 20,
    marginBottom: 16,
  },
  deliveryProcessSteps: {
    gap: 12,
  },
  deliveryStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Poppins",
    color: "white",
  },
  stepText: {
    fontSize: 14,
    fontFamily: "Poppins",
    flex: 1,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    marginTop: 20,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Poppins",
  },
  codUnavailableMessage: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
    marginTop: heightToDp(1),
  },
  codUnavailableTitle: {
    fontSize: widthToDp(4),
    fontWeight: "700",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  codUnavailableText: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  urgentDeliveryOption: {
    borderWidth: 1,
    borderRadius: 8,
    padding: widthToDp(4),
  },
  urgentDeliveryContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  checkboxContainer: {
    marginRight: widthToDp(3),
  },
  urgentDeliveryImage: {
    width: widthToDp(12),
    height: widthToDp(12),
    borderRadius: widthToDp(2),
    marginRight: widthToDp(2.5),
    backgroundColor: "#FDFBF7",
  },
  checkbox: {
    width: widthToDp(5.33),
    height: widthToDp(5.33),
    borderRadius: 4,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  checkmark: {
    color: "white",
    fontSize: widthToDp(3.5),
    fontWeight: "bold",
  },
  urgentDeliveryInfo: {
    flex: 1,
  },
  urgentDeliveryTitle: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
    marginBottom: heightToDp(0.5),
  },
  urgentDeliveryDescription: {
    fontSize: widthToDp(3.5),
    fontFamily: "Poppins",
  },
  urgentDeliveryPrice: {
    fontSize: widthToDp(4),
    fontWeight: "600",
    fontFamily: "Poppins",
  },
});
