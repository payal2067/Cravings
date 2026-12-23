import mongoose from "mongoose";
import Restaurant from "../models/restaurant.model.js";
import Order from "../models/order.model.js";
import {
  uploadMultipleImages,
  deleteMultipleImages,
  uploadSingleImage,
  deleteSingleImage,
} from "../utils/image.service.js";
import Menu from "../models/menu.model.js";

const ORDER_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "pickedUp",
  "onTheWay",
  "outForDelivery",
  "undeliverable",
  "delivered",
  "cancelled",
  "failed",
  "rejected",
];

const RESTAURANT_ALLOWED_ORDER_STATUSES = [
  "accepted",
  "preparing",
  "ready",
  "pickedUp",
  "rejected",
];

const RESTAURANT_STATUS_NOTES = {
  accepted: "Order accepted by restaurant",
  preparing: "Restaurant started preparing the order",
  ready: "Order is ready for rider pickup",
  pickedUp: "Parcel handed over to rider by restaurant",
  rejected: "Order rejected by restaurant",
};

const enrichOrdersWithMenuItems = (orders, menuDoc) => {
  const itemLookup = new Map();
  if (menuDoc?.menuItems) {
    for (const mi of menuDoc.menuItems) {
      itemLookup.set(mi._id.toString(), {
        itemName: mi.itemName,
        price: mi.price,
      });
    }
  }

  return orders.map((order) => {
    const obj = order.toObject ? order.toObject() : order;
    obj.orderItems = (obj.orderItems || []).map((entry) => {
      const meta = itemLookup.get(entry.itemId?.toString());
      return {
        ...entry,
        itemName: meta?.itemName || "Menu Item",
        price: meta?.price ?? null,
      };
    });
    return obj;
  });
};

export const RestaurantGetData = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const managerId = req.query.id;

    console.log("Current User:", currentUser);
    console.log("Manager ID:", managerId);

    if (currentUser._id.toString() !== managerId) {
      const error = new Error("Unauthorized Access");
      error.statusCode = 401;
      return next(error);
    }

    const restaurantData = await Restaurant.findOne({ managerId });

    if (restaurantData) {
      res.status(200).json({
        message: "Restaurant Fetched Successfully",
        data: restaurantData,
      });
    } else {
      res.status(200).json({
        message: "No restaurant Data Found",
        data: {},
      });
    }
  } catch (error) {
    console.log("RestaurantAddMenuItem error:", error);
    next(error);
  }
};

// export const RestaurantUpdateProfile = async (req, res, next) => {
//   try {
//     const currentUser = req.user;
//     const restaurantDataFromFE = req.body;
//     const coverImageFromFE = req.files?.coverImage;
//     const restaurantImageFromFE = req.files?.restaurantImage;

//     const dataKeys = Object.keys(restaurantDataFromFE);

//     dataKeys.forEach((key) => {
//       if (!restaurantDataFromFE[key]) {
//         const error = new Error(`Missing required field: ${key}`);
//         error.statusCode = 400;
//         return next(error);
//       }
//     });

//     const existingRestaurant = await Restaurant.findOne({
//       managerId: currentUser._id,
//     });

//     if (!existingRestaurant) {
//       if (coverImageFromFE) {
//         const coverImage = await uploadSingleImage(
//           coverImageFromFE,
//           `restaurant/${currentUser.phone}/coverPhoto`,
//         );
//         dataKeys.push("coverImage");
//         restaurantDataFromFE.coverImage = coverImage;
//       }

//       if (restaurantImageFromFE && restaurantImageFromFE.length > 0) {
//         const restaurantImage = await uploadMultipleImages(
//           restaurantImageFromFE,
//           `restaurant/${currentUser.phone}/restaurantPhotos`,
//         );
//         dataKeys.push("restaurantImage");
//         restaurantDataFromFE.restaurantImage = restaurantImage;
//       }

//       const newRestaurant = await Restaurant.create({
//         managerId: currentUser._id,
//         ...restaurantDataFromFE,
//       });
//       return res.status(201).json({
//         message: "Restaurant profile created successfully",
//         data: newRestaurant,
//       });
//     } else {
//       if (coverImageFromFE) {
//         await deleteSingleImage(existingRestaurant.coverImage);

//         const coverImage = await uploadSingleImage(
//           coverImageFromFE,
//           `restaurant/${currentUser.phone}/coverPhoto`,
//         );
//         dataKeys.push("coverImage");
//         restaurantDataFromFE.coverImage = coverImage;
//       }
//       if (restaurantImageFromFE && restaurantImageFromFE.length > 0) {
//         await deleteMultipleImages(existingRestaurant.restaurantImage);

//         const restaurantImage = await uploadMultipleImages(
//           restaurantImageFromFE,
//           `restaurant/${currentUser.phone}/restaurantPhotos`,
//         );
//         dataKeys.push("restaurantImage");
//         restaurantDataFromFE.restaurantImage = restaurantImage;
//       }
//       dataKeys.forEach((key) => {
//         existingRestaurant[key] =
//           restaurantDataFromFE[key] || existingRestaurant[key];
//       });
//       await existingRestaurant.save();
//       return res.status(200).json({
//         message: "Restaurant profile updated successfully",
//         data: existingRestaurant,
//       });
//     }
//   } catch (error) {
//     console.log(error.message);
//     next();
//   }
// };

export const RestaurantUpdateInfo = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const {
      restaurantName,
      description,
      restaurantType,
      cuisineTypes,
      contactEmail,
      contactPhone,
      openingTime,
      closingTime,
    } = req.body;

    if (
      !restaurantName ||
      !description ||
      !restaurantType ||
      !cuisineTypes ||
      !contactEmail ||
      !contactPhone ||
      !openingTime ||
      !closingTime
    ) {
      const error = new Error("All fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const cuisineTypesArray = cuisineTypes
      .split(",")
      .map((type) => type.trim());
    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });
    if (!existingRestaurant) {
      const newRestaurant = await Restaurant.create({
        managerId: currentUser._id,
        restaurantName,
        description,
        restaurantType,
        cuisineTypes: cuisineTypesArray,
        contactDetails: {
          email: contactEmail,
          phone: contactPhone,
        },
        servingHours: {
          openingTime,
          closingTime,
        },
      });
      return res.status(201).json({
        message: "Restaurant profile created successfully",
        data: newRestaurant,
      });
    } else {
      existingRestaurant.restaurantName = restaurantName;
      existingRestaurant.description = description;
      existingRestaurant.restaurantType = restaurantType;
      existingRestaurant.cuisineTypes = cuisineTypesArray;
      existingRestaurant.contactDetails.email = contactEmail;
      existingRestaurant.contactDetails.phone = contactPhone;
      existingRestaurant.servingHours.openingTime = openingTime;
      existingRestaurant.servingHours.closingTime = closingTime;
      await existingRestaurant.save();
      return res.status(200).json({
        message: "Restaurant profile updated successfully",
        data: existingRestaurant,
      });
    }
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const OpenRestaurant = async (req, res, next) => {
  try {
    const currentUser = req.user;

    const OpenStatus = req.params.openStatus;

    console.log("Open Status is", OpenStatus);

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    existingRestaurant.isOpen = OpenStatus;

    await existingRestaurant.save();

    return res.status(200).json({
      message: `${OpenStatus ? "Restaurant is Live Now" : "Restaurant is Offline"}`,
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next();
  }
};

export const RestaurantUpdateLegalInfo = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { legalName, companyType } = req.body;

    if (!legalName || !companyType) {
      const error = new Error("All fields are required");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    existingRestaurant.legal = {
      legalName,
      companyType,
    };

    await existingRestaurant.save();

    return res.status(200).json({
      message: "Legal information updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next();
  }
};

export const RestaurantAddMenuItem = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const {
      itemName,
      description,
      price,
      category,
      foodType,
      status,
      isTopRated,
      isRecommended,
      isNew,
      isDeleted,
    } = req.body;
    const itemImageFromFE = req.file;

    console.log("Received data:", {
      itemName,
      description,
      price,
      category,
      foodType,
      status,
      isTopRated,
      isRecommended,
      isNew,
      isDeleted,
      itemImageFromFE,
    });

    if (
      !itemName ||
      !description ||
      !price ||
      !category ||
      !foodType ||
      !status
    ) {
      const error = new Error("All fields are required");
      error.statusCode = 400;
      return next(error);
    }

    if (!itemImageFromFE) {
      const error = new Error("Item image is required");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });
    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    console.log("Lets UploadImage");

    const itemImage = await uploadSingleImage(
      itemImageFromFE,
      `restaurant/${currentUser.phone}/menuItems`,
    );

    console.log("itemImage after upload:", itemImage);

    const existingMenuItem = await Menu.findOne({
      restaurantId: existingRestaurant._id,
    });

    console.log("Lets Add the Menu");

    if (existingMenuItem) {
      existingMenuItem.menuItems.push({
        itemName,
        description,
        price,
        category,
        foodType,
        status,
        isTopRated,
        isRecommended,
        isNew,
        isDeleted,
        image: itemImage,
      });

      console.log("Existing Menu Item after push");
      await existingMenuItem.save();
      return res.status(200).json({
        message: "Menu item added successfully",
        data: existingMenuItem,
      });
    } else {
      const newItem = {
        itemName,
        description,
        price,
        category,
        foodType,
        status,
        isTopRated,
        isRecommended,
        isNew,
        isDeleted,
        image: itemImage,
      };

      console.log("New Item to be added");
      const newMenuItem = await Menu.create({
        restaurantId: existingRestaurant._id,
        menuItems: [newItem],
      });

      return res.status(201).json({
        message: "Menu item added successfully",
        data: newMenuItem,
      });
    }
  } catch (error) {
    console.log(error.message);
    next();
  }
};

export const RestaurantMenuItems = async (req, res, next) => {
  try {
    const currentUser = req.user;

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });
    if (!existingRestaurant) {
      return res.status(200).json({
        message: "Complete your restaurant profile to add menu items",
        data: [],
      });
    }

    const existingMenuItem = await Menu.findOne({
      restaurantId: existingRestaurant._id,
    });

    if (!existingMenuItem) {
      return res.status(200).json({
        message: "No menu items added yet",
        data: [],
      });
    }

    // console.log("Existing Menu Items:", existingMenuItem.menuItems);

    const activeMenuItems = existingMenuItem.menuItems.filter(
      (item) => !item.isDeleted,
    );

    return res.status(200).json({
      message: "Menu items fetched successfully",
      data: activeMenuItems,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
};

const getMenuContext = async (currentUser, itemId, next) => {
  const existingRestaurant = await Restaurant.findOne({
    managerId: currentUser._id,
  });

  if (!existingRestaurant) {
    const error = new Error("Restaurant Not Found");
    error.statusCode = 404;
    return next(error);
  }

  const existingMenu = await Menu.findOne({
    restaurantId: existingRestaurant._id,
  });

  if (!existingMenu) {
    const error = new Error("Menu Items Not Found");
    error.statusCode = 404;
    return next(error);
  }

  const menuItem = existingMenu.menuItems.id(itemId);

  // console.log("Menu Item Found:", menuItem);

  if (!menuItem) {
    const error = new Error("Menu Item Not Found");
    error.statusCode = 404;
    return next(error);
  }

  return { existingMenu, menuItem, existingRestaurant };
};

export const RestaurantUpdateMenuItem = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { itemId } = req.params;
    const context = await getMenuContext(currentUser, itemId, next);

    if (!context) return;

    const { existingMenu, menuItem } = context;
    const { itemName, description, price, category, foodType, status } =
      req.body;
    const itemImageFromFE = req.file;

    if (itemName !== undefined) menuItem.itemName = itemName;
    if (description !== undefined) menuItem.description = description;
    if (price !== undefined && price !== "") menuItem.price = Number(price);
    if (category !== undefined) menuItem.category = category;
    if (foodType !== undefined) menuItem.foodType = foodType;
    if (status !== undefined) menuItem.status = status;

    const isTopRated = parseBoolean(req.body.isTopRated);
    const isRecommended = parseBoolean(req.body.isRecommended);
    const isNew = parseBoolean(req.body.isNew);

    if (isTopRated !== undefined) menuItem.isTopRated = isTopRated;
    if (isRecommended !== undefined) menuItem.isRecommended = isRecommended;
    if (isNew !== undefined) menuItem.isNew = isNew;

    if (itemImageFromFE) {
      if (menuItem.image?.publicId) {
        await deleteSingleImage(menuItem.image);
      }
      const updatedImage = await uploadSingleImage(
        itemImageFromFE,
        `restaurant/${currentUser.phone}/menuItems`,
      );
      menuItem.image = updatedImage;
    }

    existingMenu.markModified("menuItems");
    await existingMenu.save();
    // console.log("Menu Item Updated:", menuItem);

    return res.status(200).json({
      message: "Menu item updated successfully",
      data: menuItem,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateMenuItemStatus = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { itemId } = req.params;
    const status = req.query.status || req.body?.status;

    if (!status) {
      const error = new Error("Status is required");
      error.statusCode = 400;
      return next(error);
    }

    const allowedStatus = ["available", "unavailable", "discontinued"];
    if (!allowedStatus.includes(status)) {
      const error = new Error("Invalid status value");
      error.statusCode = 400;
      return next(error);
    }

    const context = await getMenuContext(currentUser, itemId, next);
    if (!context) return;

    const { existingMenu, menuItem } = context;
    menuItem.status = status;

    existingMenu.markModified("menuItems");
    await existingMenu.save();

    return res.status(200).json({
      message: "Menu item status updated successfully",
      data: menuItem,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantToggleMenuItemControl = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { itemId } = req.params;
    const control = req.query.control || req.body?.control;

    const allowedControls = ["isTopRated", "isRecommended", "isNew"];

    if (!allowedControls.includes(control)) {
      const error = new Error("Invalid control value");
      error.statusCode = 400;
      return next(error);
    }

    const context = await getMenuContext(currentUser, itemId, next);
    if (!context) return;

    const { existingMenu, menuItem } = context;
    menuItem[control] = !menuItem[control];

    existingMenu.markModified("menuItems");
    await existingMenu.save();

    return res.status(200).json({
      message: "Menu item control updated successfully",
      data: menuItem,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantDeleteMenuItem = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { itemId } = req.params;

    const context = await getMenuContext(currentUser, itemId, next);
    if (!context) return;

    const { existingMenu, menuItem } = context;
    menuItem.isDeleted = true;
    menuItem.status = "discontinued";

    existingMenu.markModified("menuItems");
    await existingMenu.save();

    return res.status(200).json({
      message: "Menu item deleted successfully",
      data: menuItem,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantDeleteMenuItemImage = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { itemId } = req.params;

    const context = await getMenuContext(currentUser, itemId, next);
    if (!context) return;

    const { existingMenu, menuItem } = context;

    if (!menuItem.image?.url && !menuItem.image?.publicId) {
      const error = new Error("No image found for this menu item");
      error.statusCode = 404;
      return next(error);
    }

    if (menuItem.image?.publicId) {
      await deleteSingleImage(menuItem.image);
    }

    menuItem.image = undefined;

    existingMenu.markModified("menuItems");
    await existingMenu.save();

    return res.status(200).json({
      message: "Menu item image deleted successfully",
      data: menuItem,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateAddress = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { address, city, state, pinCode, country, geoLat, geoLon } = req.body;

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    existingRestaurant.address = address ?? existingRestaurant.address;
    existingRestaurant.city = city ?? existingRestaurant.city;
    existingRestaurant.state = state ?? existingRestaurant.state;
    existingRestaurant.pinCode = pinCode ?? existingRestaurant.pinCode;
    existingRestaurant.country = country ?? existingRestaurant.country;
    if (geoLat && geoLon) {
      existingRestaurant.geoLocation = {
        lat: String(geoLat),
        lon: String(geoLon),
      };
    }

    await existingRestaurant.save();
    return res.status(200).json({
      message: "Address updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateBankingDocuments = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { bankName, accountNumber, ifscCode, panCard, gst, fssai } = req.body;

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    existingRestaurant.financialDetails = {
      bankName: bankName ?? existingRestaurant.financialDetails?.bankName ?? "",
      accountNumber:
        accountNumber ??
        existingRestaurant.financialDetails?.accountNumber ??
        "",
      ifscCode: ifscCode ?? existingRestaurant.financialDetails?.ifscCode ?? "",
    };
    existingRestaurant.documents = {
      panCard: panCard ?? existingRestaurant.documents?.panCard ?? "",
      gstCertificate: gst ?? existingRestaurant.documents?.gstCertificate ?? "",
      fssaiCertificate:
        fssai ?? existingRestaurant.documents?.fssaiCertificate ?? "",
    };

    await existingRestaurant.save();
    return res.status(200).json({
      message: "Banking & Documents updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateSocialMediaLinks = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const { socialMediaLinks } = req.body;

    if (!Array.isArray(socialMediaLinks)) {
      const error = new Error("socialMediaLinks must be an array");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    existingRestaurant.socialMediaLinks = socialMediaLinks;
    await existingRestaurant.save();
    return res.status(200).json({
      message: "Social media links updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateCoverPhoto = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const coverImageFromFE = req.file;

    if (!coverImageFromFE) {
      const error = new Error("Cover image is required");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    if (existingRestaurant.coverImage?.publicId) {
      await deleteSingleImage(existingRestaurant.coverImage);
    }

    const coverImage = await uploadSingleImage(
      coverImageFromFE,
      `restaurant/${currentUser.phone}/coverPhoto`,
    );
    existingRestaurant.coverImage = coverImage;

    await existingRestaurant.save();
    return res.status(200).json({
      message: "Cover photo updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantUpdateRestaurantImages = async (req, res, next) => {
  try {
    const currentUser = req.user;
    const restaurantImagesFromFE = req.files;

    if (!restaurantImagesFromFE || restaurantImagesFromFE.length === 0) {
      const error = new Error("At least one restaurant image is required");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: currentUser._id,
    });

    if (!existingRestaurant) {
      const error = new Error("Restaurant Not Found");
      error.statusCode = 404;
      return next(error);
    }

    if (existingRestaurant.restaurantImage?.length > 0) {
      await deleteMultipleImages(existingRestaurant.restaurantImage);
    }

    const restaurantImages = await uploadMultipleImages(
      restaurantImagesFromFE,
      `restaurant/${currentUser.phone}/restaurantPhotos`,
    );
    existingRestaurant.restaurantImage = restaurantImages;

    await existingRestaurant.save();
    return res.status(200).json({
      message: "Restaurant images updated successfully",
      data: existingRestaurant,
    });
  } catch (error) {
    console.log(error.message);
    next(error);
  }
};

export const RestaurantGetDashboardStats = async (req, res, next) => {
  try {
    const existingRestaurant = await Restaurant.findOne({
      managerId: req.user._id,
    });

    if (!existingRestaurant) {
      return res.status(200).json({
        message: "Complete your restaurant profile to view dashboard stats",
        data: {
          totalOrders: 0,
          pendingOrders: 0,
          preparingOrders: 0,
          readyOrders: 0,
          deliveredOrders: 0,
          totalRevenue: 0,
          isOpen: false,
          averageRating: 0,
          recentOrders: [],
        },
      });
    }

    const [orders, menuDoc] = await Promise.all([
      Order.find({ restaurantId: existingRestaurant._id })
        .sort({ createdAt: -1 })
        .populate({
          path: "customerId",
          select: "customerId",
          populate: { path: "customerId", select: "fullName phone email" },
        }),
      Menu.findOne({ restaurantId: existingRestaurant._id }),
    ]);

    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (o) => o.orderStatus === "pending",
    ).length;
    const preparingOrders = orders.filter((o) =>
      ["accepted", "preparing"].includes(o.orderStatus),
    ).length;
    const readyOrders = orders.filter((o) => o.orderStatus === "ready").length;
    const deliveredOrders = orders.filter(
      (o) => o.orderStatus === "delivered",
    ).length;
    const totalRevenue = orders
      .filter((o) => !["cancelled", "failed", "rejected"].includes(o.orderStatus))
      .reduce((sum, o) => sum + (o.billDetails?.totalAmount || 0), 0);

    const ratedOrders = orders.filter((o) => o.restaurantRating?.rating);
    const totalReviews = ratedOrders.length;
    const recentReviews = ratedOrders
      .sort(
        (a, b) =>
          new Date(b.restaurantRating?.submittedAt || b.updatedAt) -
          new Date(a.restaurantRating?.submittedAt || a.updatedAt),
      )
      .slice(0, 5)
      .map((o) => ({
        orderId: o._id,
        customerName: o.customerId?.customerId?.fullName || "Customer",
        rating: o.restaurantRating.rating,
        feedback: o.restaurantRating.feedback || "",
        submittedAt: o.restaurantRating.submittedAt || o.updatedAt,
      }));

    const recentOrders = enrichOrdersWithMenuItems(orders.slice(0, 5), menuDoc);

    return res.status(200).json({
      message: "Restaurant dashboard stats fetched successfully",
      data: {
        totalOrders,
        pendingOrders,
        preparingOrders,
        readyOrders,
        deliveredOrders,
        totalRevenue,
        isOpen: Boolean(existingRestaurant.isOpen),
        averageRating: existingRestaurant.averageRating || 0,
        totalReviews,
        recentReviews,
        recentOrders,
      },
    });
  } catch (error) {
    console.log("RestaurantGetDashboardStats error:", error.message);
    next(error);
  }
};

export const RestaurantGetOrders = async (req, res, next) => {
  try {
    const existingRestaurant = await Restaurant.findOne({
      managerId: req.user._id,
    });

    if (!existingRestaurant) {
      return res.status(200).json({
        message: "Complete your restaurant profile to view orders",
        data: [],
      });
    }

    const { status } = req.query;
    const filter = { restaurantId: existingRestaurant._id };

    if (status && status !== "all") {
      if (!ORDER_STATUSES.includes(status)) {
        const error = new Error("Invalid order status filter");
        error.statusCode = 400;
        return next(error);
      }
      filter.orderStatus = status;
    }

    const [orders, menuDoc] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .populate({
          path: "customerId",
          select: "customerId",
          populate: { path: "customerId", select: "fullName phone email" },
        })
        .populate({
          path: "riderId",
          select: "riderId vehicleDetails",
          populate: { path: "riderId", select: "fullName phone" },
        }),
      Menu.findOne({ restaurantId: existingRestaurant._id }),
    ]);

    return res.status(200).json({
      message: "Restaurant orders fetched successfully",
      data: enrichOrdersWithMenuItems(orders, menuDoc),
    });
  } catch (error) {
    console.log("RestaurantGetOrders error:", error.message);
    next(error);
  }
};

export const RestaurantUpdateOrderStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { orderStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      const error = new Error("Invalid order ID");
      error.statusCode = 400;
      return next(error);
    }

    if (!RESTAURANT_ALLOWED_ORDER_STATUSES.includes(orderStatus)) {
      const error = new Error("Invalid order status update for restaurant");
      error.statusCode = 400;
      return next(error);
    }

    const existingRestaurant = await Restaurant.findOne({
      managerId: req.user._id,
    });
    if (!existingRestaurant) {
      const error = new Error("Restaurant not found");
      error.statusCode = 404;
      return next(error);
    }

    const order = await Order.findOne({
      _id: orderId,
      restaurantId: existingRestaurant._id,
    });

    if (!order) {
      const error = new Error("Order not found for this restaurant");
      error.statusCode = 404;
      return next(error);
    }

    if (orderStatus === "pickedUp") {
      if (order.orderStatus !== "ready") {
        const error = new Error(
          "Mark the order as 'ready' before handing over to the rider",
        );
        error.statusCode = 400;
        return next(error);
      }
      if (!order.riderId) {
        const error = new Error(
          "No rider has accepted this order yet. Wait for a rider before handover",
        );
        error.statusCode = 400;
        return next(error);
      }
      order.handedOverToRiderAt = new Date();
    }

    order.orderStatus = orderStatus;
    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: orderStatus,
      note: RESTAURANT_STATUS_NOTES[orderStatus] || "",
      updatedBy: "restaurant",
      timestamp: new Date(),
    });

    await order.save();

    await order.populate([
      {
        path: "customerId",
        select: "customerId",
        populate: { path: "customerId", select: "fullName phone email" },
      },
      {
        path: "riderId",
        select: "riderId vehicleDetails",
        populate: { path: "riderId", select: "fullName phone" },
      },
    ]);

    const menuDoc = await Menu.findOne({ restaurantId: existingRestaurant._id });
    const [enrichedOrder] = enrichOrdersWithMenuItems([order], menuDoc);

    return res.status(200).json({
      message:
        orderStatus === "pickedUp"
          ? "Parcel handed over to rider successfully!"
          : `Order marked as '${orderStatus}'`,
      data: enrichedOrder,
    });
  } catch (error) {
    console.log("RestaurantUpdateOrderStatus error:", error.message);
    next(error);
  }
};