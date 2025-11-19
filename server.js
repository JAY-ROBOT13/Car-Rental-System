// server.js - Backend Node.js Server
const express = require('express');
const fs = require('fs');
const path = require('path');
const Papa = require('papaparse');
const cors = require('cors');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Helper function to read CSV
function readCSV(filename) {
    const filePath = path.join(__dirname, filename);
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const result = Papa.parse(fileContent, { header: true, skipEmptyLines: true });
    return result.data;
}

// Helper function to write CSV
function writeCSV(filename, data) {
    const filePath = path.join(__dirname, filename);
    const csv = Papa.unparse(data);
    fs.writeFileSync(filePath, csv);
}

// API Routes

// Get all cars
app.get('/api/cars', (req, res) => {
    try {
        const cars = readCSV('cars.csv');
        res.json(cars);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load cars' });
    }
});

// Get available cars
app.get('/api/cars/available', (req, res) => {
    try {
        const cars = readCSV('cars.csv');
        const available = cars.filter(car => car.status === 'available');
        res.json(available);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load cars' });
    }
});

// User login
app.post('/api/login', (req, res) => {
    try {
        const { email, password } = req.body;
        const users = readCSV('users.csv');
        
        const user = users.find(u => u.email === email && u.password === password);
        
        if (user) {
            res.json({ 
                success: true, 
                user: { id: user.id, name: user.name, email: user.email }
            });
        } else {
            res.json({ success: false, message: 'Invalid credentials' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Login failed' });
    }
});

// User registration
app.post('/api/register', (req, res) => {
    try {
        const { name, email, password } = req.body;
        const users = readCSV('users.csv');
        
        // Check if email already exists
        if (users.find(u => u.email === email)) {
            return res.json({ success: false, message: 'Email already exists' });
        }
        
        const newId = Math.max(...users.map(u => parseInt(u.id)), 0) + 1;
        const newUser = { id: newId.toString(), name, email, password };
        
        users.push(newUser);
        writeCSV('users.csv', users);
        
        res.json({ 
            success: true, 
            user: { id: newUser.id, name: newUser.name, email: newUser.email }
        });
    } catch (error) {
        res.status(500).json({ error: 'Registration failed' });
    }
});

// Create booking
app.post('/api/bookings', (req, res) => {
    try {
        const { userId, carId, startDate, endDate } = req.body;
        const bookings = readCSV('bookings.csv');
        const cars = readCSV('cars.csv');
        
        // Find the car
        const car = cars.find(c => c.id === carId);
        if (!car || car.status !== 'available') {
            return res.json({ success: false, message: 'Car not available' });
        }
        
        // Calculate days and total price
        const start = new Date(startDate);
        const end = new Date(endDate);
        const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
        const totalPrice = (days * parseFloat(car.price_per_day)).toFixed(2);
        
        // Create new booking
        const newId = Math.max(...bookings.map(b => parseInt(b.id)), 0) + 1;
        const newBooking = {
            id: newId.toString(),
            user_id: userId,
            car_id: carId,
            start_date: startDate,
            end_date: endDate,
            total_price: totalPrice
        };
        
        bookings.push(newBooking);
        writeCSV('bookings.csv', bookings);
        
        // Update car status to booked
        car.status = 'booked';
        writeCSV('cars.csv', cars);
        
        res.json({ success: true, booking: newBooking });
    } catch (error) {
        res.status(500).json({ error: 'Booking failed' });
    }
});

// Get user bookings
app.get('/api/bookings/:userId', (req, res) => {
    try {
        const { userId } = req.params;
        const bookings = readCSV('bookings.csv');
        const cars = readCSV('cars.csv');
        
        const userBookings = bookings
            .filter(b => b.user_id === userId)
            .map(booking => {
                const car = cars.find(c => c.id === booking.car_id);
                return {
                    ...booking,
                    carBrand: car ? car.brand : 'Unknown',
                    carModel: car ? car.model : 'Unknown'
                };
            });
        
        res.json(userBookings);
    } catch (error) {
        res.status(500).json({ error: 'Failed to load bookings' });
    }
});

// Cancel booking
app.delete('/api/bookings/:bookingId', (req, res) => {
    try {
        const { bookingId } = req.params;
        const bookings = readCSV('bookings.csv');
        const cars = readCSV('cars.csv');
        
        const booking = bookings.find(b => b.id === bookingId);
        if (!booking) {
            return res.json({ success: false, message: 'Booking not found' });
        }
        
        // Remove booking
        const updatedBookings = bookings.filter(b => b.id !== bookingId);
        writeCSV('bookings.csv', updatedBookings);
        
        // Update car status back to available
        const car = cars.find(c => c.id === booking.car_id);
        if (car) {
            car.status = 'available';
            writeCSV('cars.csv', cars);
        }
        
        res.json({ success: true, message: 'Booking cancelled' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to cancel booking' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});