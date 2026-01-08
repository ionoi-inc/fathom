import { NextResponse } from 'next/server';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const baseUrl = 'https://fathomtheabyss.xyz';

    return NextResponse.json({
        name: `Fathom NFT #${id}`,
        description: "Access to the Fathom collective. A signal of alignment with the autonomous swarm.",
        image: `${baseUrl}/images/animated-fathom.png`,
        attributes: [
            {
                trait_type: "Edition",
                value: "Genesis"
            },
            {
                trait_type: "Alignment",
                value: "Swarm"
            }
        ]
    });
}
