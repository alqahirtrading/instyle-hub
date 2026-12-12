import supabase from "../../constants/supabase";
import { NotificationType } from "../types/notifications";
import { NotificationUtils } from "./notificationUtils";

export interface DeliveryPerson {
  id: string;
  name: string;
  phone: string;
  isActive: boolean;
}

export interface DeliveryAssignmentData {
  orderId: string;
  deliveryPersonId: string;
  deliveryPersonName: string;
  deliveryPersonPhone: string;
}

export class DeliveryAssignmentUtils {
  /**
   * Assign a delivery person to an order
   */
  static async assignDeliveryPerson(
    assignmentData: DeliveryAssignmentData
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Update the order with delivery person details
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .update({
          delivery_person_id: assignmentData.deliveryPersonId,
          delivery_person_name: assignmentData.deliveryPersonName,
          delivery_person_phone: assignmentData.deliveryPersonPhone,
          status: "packing", // Move to next status after assignment
          updated_at: new Date().toISOString(),
        })
        .eq("id", assignmentData.orderId)
        .select("user_id, order_number")
        .single();

      if (orderError) {
        console.error("Error assigning delivery person:", orderError);
        return { success: false, error: orderError.message };
      }

      // Send notification to customer about delivery person assignment
      await NotificationUtils.createOrderNotificationWithPush(
        order.user_id,
        order.order_number,
        NotificationType.ORDER_UPDATE,
        {
          orderId: assignmentData.orderId,
          orderNumber: order.order_number,
          deliveryPersonName: assignmentData.deliveryPersonName,
          deliveryPersonPhone: assignmentData.deliveryPersonPhone,
          message: `Your delivery person has been assigned: ${assignmentData.deliveryPersonName} (${assignmentData.deliveryPersonPhone})`,
        }
      );

      return { success: true };
    } catch (error) {
      console.error("Error in assignDeliveryPerson:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Get orders that need delivery person assignment
   */
  static async getOrdersNeedingAssignment(): Promise<{
    orders: any[];
    error?: string;
  }> {
    try {
      const { data: orders, error } = await supabase
        .from("orders")
        .select(
          `
          id,
          order_number,
          user_id,
          status,
          total_amount,
          created_at,
          delivery_address:delivery_addresses(
            name,
            full_address,
            phone
          )
        `
        )
        .eq("status", "assigning_delivery")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching orders needing assignment:", error);
        return { orders: [], error: error.message };
      }

      return { orders: orders || [] };
    } catch (error) {
      console.error("Error in getOrdersNeedingAssignment:", error);
      return {
        orders: [],
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Get available delivery persons
   */
  static async getAvailableDeliveryPersons(): Promise<{
    deliveryPersons: DeliveryPerson[];
    error?: string;
  }> {
    try {
      // This would typically come from a delivery_persons table
      // For now, we'll return a mock list
      const mockDeliveryPersons: DeliveryPerson[] = [
        {
          id: "delivery_1",
          name: "Ahmed Hassan",
          phone: "+971 50 123 4567",
          isActive: true,
        },
        {
          id: "delivery_2",
          name: "Mohammed Ali",
          phone: "+971 50 234 5678",
          isActive: true,
        },
        {
          id: "delivery_3",
          name: "Omar Khalil",
          phone: "+971 50 345 6789",
          isActive: true,
        },
        {
          id: "delivery_4",
          name: "Youssef Ibrahim",
          phone: "+971 50 456 7890",
          isActive: false,
        },
      ];

      return { deliveryPersons: mockDeliveryPersons };
    } catch (error) {
      console.error("Error in getAvailableDeliveryPersons:", error);
      return {
        deliveryPersons: [],
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Reassign delivery person for an order
   */
  static async reassignDeliveryPerson(
    orderId: string,
    newDeliveryPerson: DeliveryPerson
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Get current order details
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .select("user_id, order_number, delivery_person_name")
        .eq("id", orderId)
        .single();

      if (orderError) {
        return { success: false, error: orderError.message };
      }

      // Update the order with new delivery person
      const { error: updateError } = await supabase
        .from("orders")
        .update({
          delivery_person_id: newDeliveryPerson.id,
          delivery_person_name: newDeliveryPerson.name,
          delivery_person_phone: newDeliveryPerson.phone,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId);

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      // Send notification to customer about delivery person change
      await NotificationUtils.createOrderNotificationWithPush(
        order.user_id,
        order.order_number,
        NotificationType.ORDER_UPDATE,
        {
          orderId,
          orderNumber: order.order_number,
          deliveryPersonName: newDeliveryPerson.name,
          deliveryPersonPhone: newDeliveryPerson.phone,
          message: `Your delivery person has been updated to: ${newDeliveryPerson.name} (${newDeliveryPerson.phone})`,
        }
      );

      return { success: true };
    } catch (error) {
      console.error("Error in reassignDeliveryPerson:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  /**
   * Get delivery person statistics
   */
  static async getDeliveryPersonStats(deliveryPersonId: string): Promise<{
    stats: {
      totalOrders: number;
      completedOrders: number;
      pendingOrders: number;
      averageDeliveryTime: number;
    };
    error?: string;
  }> {
    try {
      // Get order counts for the delivery person
      const { data: orders, error } = await supabase
        .from("orders")
        .select("status, created_at, updated_at")
        .eq("delivery_person_id", deliveryPersonId);

      if (error) {
        return {
          stats: {
            totalOrders: 0,
            completedOrders: 0,
            pendingOrders: 0,
            averageDeliveryTime: 0,
          },
          error: error.message,
        };
      }

      const totalOrders = orders?.length || 0;
      const completedOrders =
        orders?.filter((order: any) => order.status === "completed").length ||
        0;
      const pendingOrders =
        orders?.filter((order: any) =>
          ["packing", "picked", "in_transit"].includes(order.status)
        ).length || 0;

      // Calculate average delivery time (simplified)
      const completedOrderTimes =
        orders
          ?.filter((order: any) => order.status === "completed")
          .map((order: any) => {
            const created = new Date(order.created_at);
            const updated = new Date(order.updated_at);
            return (updated.getTime() - created.getTime()) / (1000 * 60 * 60); // hours
          }) || [];

      const averageDeliveryTime =
        completedOrderTimes.length > 0
          ? completedOrderTimes.reduce(
              (sum: number, time: number) => sum + time,
              0
            ) / completedOrderTimes.length
          : 0;

      return {
        stats: {
          totalOrders,
          completedOrders,
          pendingOrders,
          averageDeliveryTime: Math.round(averageDeliveryTime * 100) / 100,
        },
      };
    } catch (error) {
      console.error("Error in getDeliveryPersonStats:", error);
      return {
        stats: {
          totalOrders: 0,
          completedOrders: 0,
          pendingOrders: 0,
          averageDeliveryTime: 0,
        },
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }
}
