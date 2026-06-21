import { db } from "./db.js";

async function main() {
  console.log("Cleaning up database...");
  await db.maintenanceIssue.deleteMany({});
  await db.tenant.deleteMany({});
  await db.property.deleteMany({});
  await db.landlord.deleteMany({});
  await db.artisan.deleteMany({});

  console.log("Seeding Landlords...");
  const landlord1 = await db.landlord.create({
    data: {
      name: "Mwenda Kimathi",
      phone: "+254711223344",
      email: "mwenda@rentops.co.ke"
    }
  });

  const landlord2 = await db.landlord.create({
    data: {
      name: "Wanjiku Njoroge",
      phone: "+254722334455",
      email: "wanjiku@rentops.co.ke"
    }
  });

  console.log("Seeding Properties...");
  const propKilimani = await db.property.create({
    data: {
      landlordId: landlord1.id,
      name: "Kilimani Heights Apartment",
      locationName: "Kilimani",
      informalLandmarks: "Near Yaya Centre, opposite Chaka Place"
    }
  });

  const propWestlands = await db.property.create({
    data: {
      landlordId: landlord1.id,
      name: "Westlands View Gardens",
      locationName: "Westlands",
      informalLandmarks: "Along Woodvale Grove, behind Sarit Centre"
    }
  });

  const propRoysambu = await db.property.create({
    data: {
      landlordId: landlord2.id,
      name: "Roysambu Plaza",
      locationName: "Roysambu",
      informalLandmarks: "Behind TRM (Thika Road Mall)"
    }
  });

  console.log("Seeding Tenants...");
  // Tenant in Kilimani
  const tenant1 = await db.tenant.create({
    data: {
      propertyId: propKilimani.id,
      name: "Kevo Mwangi",
      phone: "+254700111222"
    }
  });

  // Tenant in Westlands
  const tenant2 = await db.tenant.create({
    data: {
      propertyId: propWestlands.id,
      name: "Amani Achieng",
      phone: "+254700222333"
    }
  });

  // Tenants in Roysambu
  const tenant3 = await db.tenant.create({
    data: {
      propertyId: propRoysambu.id,
      name: "Joy Mutua",
      phone: "+254700333444"
    }
  });

  const tenant4 = await db.tenant.create({
    data: {
      propertyId: propRoysambu.id,
      name: "Brian Otieno",
      phone: "+254700555666"
    }
  });

  console.log("Seeding Artisans/Fundis...");
  const artisansData = [
    // PLUMBING
    {
      name: "Moses 'Maji' Omondi",
      phone: "+254711000111",
      skillCategory: "PLUMBING",
      trustScore: 4.8,
      locationBase: "Kilimani",
      isActive: true
    },
    {
      name: "Joseph 'Bomba' Kamau",
      phone: "+254711000222",
      skillCategory: "PLUMBING",
      trustScore: 4.2,
      locationBase: "Roysambu",
      isActive: true
    },
    {
      name: "Francis 'Sinki' Gakuo",
      phone: "+254711000333",
      skillCategory: "PLUMBING",
      trustScore: 4.5,
      locationBase: "Westlands",
      isActive: false // Inactive for testing matching filter
    },

    // ELECTRICAL
    {
      name: "John 'Sparks' Kiprop",
      phone: "+254722000333",
      skillCategory: "ELECTRICAL",
      trustScore: 4.9,
      locationBase: "Westlands",
      isActive: true
    },
    {
      name: "Samuel 'Shoti' Njuguna",
      phone: "+254722000444",
      skillCategory: "ELECTRICAL",
      trustScore: 4.5,
      locationBase: "Roysambu",
      isActive: true
    },
    {
      name: "Maina 'Wire' Kiarie",
      phone: "+254722000555",
      skillCategory: "ELECTRICAL",
      trustScore: 4.1,
      locationBase: "Kilimani",
      isActive: true
    },

    // APPLIANCE
    {
      name: "Peter 'Meko' Ndwiga",
      phone: "+254733000555",
      skillCategory: "APPLIANCE",
      trustScore: 4.6,
      locationBase: "Kilimani",
      isActive: true
    },
    {
      name: "David 'Friji' Wambua",
      phone: "+254733000666",
      skillCategory: "APPLIANCE",
      trustScore: 4.0,
      locationBase: "Westlands",
      isActive: true
    },

    // STRUCTURAL
    {
      name: "Alice 'Paa' Mwangi",
      phone: "+254744000777",
      skillCategory: "STRUCTURAL",
      trustScore: 4.7,
      locationBase: "Roysambu",
      isActive: true
    },
    {
      name: "Charles 'Ukuta' Maina",
      phone: "+254744000888",
      skillCategory: "STRUCTURAL",
      trustScore: 4.3,
      locationBase: "Kilimani",
      isActive: true
    }
  ];

  for (const art of artisansData) {
    await db.artisan.create({ data: art });
  }

  console.log("Database seeded successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
