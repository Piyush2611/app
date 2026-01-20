import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function Onboarding() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [stylePreference, setStylePreference] = useState('casual');
  const [comfortPriority, setComfortPriority] = useState(5);
  const [walkingActivity, setWalkingActivity] = useState('moderate');
  const [loading, setLoading] = useState(false);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required for weather-based outfit recommendations.');
        return null;
      }
      
      const location = await Location.getCurrentPositionAsync({});
      return {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      };
    } catch (error) {
      console.error('Location error:', error);
      return null;
    }
  };

  const handleContinue = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter your name');
      return;
    }

    setLoading(true);

    try {
      // Get location
      const coords = await requestLocationPermission();
      
      // Create user profile
      const response = await axios.post(`${API_URL}/api/users/onboard`, {
        name: name.trim(),
        location: location.trim() || 'Not specified',
        latitude: coords?.latitude || 37.7749,
        longitude: coords?.longitude || -122.4194,
        style_preference: stylePreference,
        comfort_priority: comfortPriority,
        walking_activity: walkingActivity
      });

      if (response.data.success) {
        // Store user ID
        await AsyncStorage.setItem('userId', response.data.user_id);
        
        // Navigate to main app
        router.replace('/(tabs)/home');
      }
    } catch (error: any) {
      console.error('Onboarding error:', error);
      Alert.alert('Error', error.response?.data?.detail || 'Failed to create profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.logo}>WearWise</Text>
          <Text style={styles.tagline}>Your daily outfit companion</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Your Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your name"
            placeholderTextColor="#888"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>City (Optional)</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., San Francisco"
            placeholderTextColor="#888"
            value={location}
            onChangeText={setLocation}
          />

          <Text style={styles.label}>Style Preference</Text>
          <View style={styles.buttonGroup}>
            {['casual', 'business_casual', 'formal'].map((style) => (
              <TouchableOpacity
                key={style}
                style={[
                  styles.optionButton,
                  stylePreference === style && styles.optionButtonActive
                ]}
                onPress={() => setStylePreference(style)}
              >
                <Text
                  style={[
                    styles.optionText,
                    stylePreference === style && styles.optionTextActive
                  ]}
                >
                  {style.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Walking Activity Level</Text>
          <View style={styles.buttonGroup}>
            {['low', 'moderate', 'high'].map((level) => (
              <TouchableOpacity
                key={level}
                style={[
                  styles.optionButton,
                  walkingActivity === level && styles.optionButtonActive
                ]}
                onPress={() => setWalkingActivity(level)}
              >
                <Text
                  style={[
                    styles.optionText,
                    walkingActivity === level && styles.optionTextActive
                  ]}
                >
                  {level}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Comfort Priority: {comfortPriority}/5</Text>
          <View style={styles.sliderContainer}>
            {[1, 2, 3, 4, 5].map((value) => (
              <TouchableOpacity
                key={value}
                style={[
                  styles.sliderDot,
                  comfortPriority >= value && styles.sliderDotActive
                ]}
                onPress={() => setComfortPriority(value)}
              />
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.continueButton, loading && styles.continueButtonDisabled]}
          onPress={handleContinue}
          disabled={loading}
        >
          <Text style={styles.continueButtonText}>
            {loading ? 'Setting up...' : 'Continue'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    marginBottom: 40,
  },
  logo: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  tagline: {
    fontSize: 16,
    color: '#888',
  },
  form: {
    marginBottom: 32,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#333',
  },
  buttonGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  optionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    alignItems: 'center',
  },
  optionButtonActive: {
    backgroundColor: '#4a90e2',
    borderColor: '#4a90e2',
  },
  optionText: {
    fontSize: 14,
    color: '#888',
    textTransform: 'capitalize',
  },
  optionTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  sliderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  sliderDot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: '#333',
  },
  sliderDotActive: {
    backgroundColor: '#4a90e2',
    borderColor: '#4a90e2',
  },
  continueButton: {
    backgroundColor: '#4a90e2',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 'auto',
  },
  continueButtonDisabled: {
    opacity: 0.5,
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});