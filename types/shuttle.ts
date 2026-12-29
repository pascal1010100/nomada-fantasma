export interface ShuttleRoute {
    id: string;
    origin: string;
    destination: string;
    price: number;
    finalPrice?: boolean;
    schedule: string[];
    duration: string;
    image: string;
    type: 'shared' | 'private';
    description?: string;
}
