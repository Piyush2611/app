import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { useRouter } from 'expo-router';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function ProfileScreen() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [stylePreference, setStylePreference] = useState('casual');
  const [comfortPriority, setComfortPriority] = useState(5);
  const [walkingActivity, setWalkingActivity] = useState('moderate');

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      const userId = await AsyncStorage.getItem('userId');
      if (!userId) return;

      const response = await axios.get(`${API_URL}/api/users/${userId}`);
      const userData = response.data;
      
      setUser(userData);
      setName(userData.name);
      setLocation(userData.location || '');
      setStylePreference(userData.style_preference || 'casual');
      setComfortPriority(userData.comfort_priority || 5);
      setWalkingActivity(userData.walking_activity || 'moderate');
    } catch (error: any) {
      console.error('Load profile error:', error);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    setLoading(true);
    try {
      await axios.put(`${API_URL}/api/users/${user.id}`, {
        name: name.trim(),
        location: location.trim(),
        style_preference: stylePreference,
        comfort_priority: comfortPriority,
        walking_activity: walkingActivity
      });

      Alert.alert('Success', 'Profile updated successfully');
      setEditing(false);
      loadUserProfile();
    } catch (error: any) {
      console.error('Update profile error:', error);
      Alert.alert('Error', 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem('userId');
            router.replace('/');
          }
        }
      ]
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={48} color="#4a90e2" />
          </View>
          <Text style={styles.headerTitle}>{user.name}</Text>
          <Text style={styles.headerSubtitle}>{user.location || 'Location not set'}</Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Profile Information</Text>
            <TouchableOpacity
              onPress={() => editing ? handleSave() : setEditing(true)}
              disabled={loading}
            >
              <Text style={styles.editButton}>
                {editing ? 'Save' : 'Edit'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              style={[
                styles.input,
                !editing && styles.inputDisabled
              ]}
              value={name}
              onChangeText={setName}
              editable={editing}
              placeholderTextColor="#888"
            />

            <Text style={styles.label}>City</Text>
            <TextInput
              style={[
                styles.input,
                !editing && styles.inputDisabled
              ]}
              value={location}
              onChangeText={setLocation}
              editable={editing}
              placeholder="e.g., San Francisco"
              placeholderTextColor="#888"
            />

            <Text style={styles.label}>Style Preference</Text>
            <View style={styles.buttonGroup}>
              {['casual', 'business_casual', 'formal'].map((style) => (
                <TouchableOpacity
                  key={style}
                  style={[
                    styles.optionButton,
                    stylePreference === style && styles.optionButtonActive,
                    !editing && styles.optionButtonDisabled
                  ]}
                  onPress={() => editing && setStylePreference(style)}
                  disabled={!editing}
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

            <Text style={styles.label}>Walking Activity</Text>
            <View style={styles.buttonGroup}>
              {['low', 'moderate', 'high'].map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[
                    styles.optionButton,
                    walkingActivity === level && styles.optionButtonActive,
                    !editing && styles.optionButtonDisabled
                  ]}
                  onPress={() => editing && setWalkingActivity(level)}
                  disabled={!editing}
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
                    comfortPriority >= value && styles.sliderDotActive,
                    !editing && styles.sliderDotDisabled
                  ]}
                  onPress={() => editing && setComfortPriority(value)}
                  disabled={!editing}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Information</Text>
          
          <View style={styles.infoCard}>
            <Ionicons name="information-circle" size={20} color="#4a90e2" />
            <View style={styles.infoContent}>
              <Text style={styles.infoTitle}>WearWise v1.0</Text>
              <Text style={styles.infoText}>
                Your daily outfit companion powered by AI
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons name="log-out" size={20} color="#ff4444" />
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
    paddingVertical: 24,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#4a90e2',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#888',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  editButton: {
    fontSize: 14,
    color: '#4a90e2',
    fontWeight: '600',
  },
  form: {
    gap: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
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
  inputDisabled: {
    opacity: 0.6,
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
  optionButtonDisabled: {
    opacity: 0.6,
  },
  optionText: {
    fontSize: 13,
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
    paddingVertical: 8,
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
  sliderDotDisabled: {
    opacity: 0.6,
  },
  infoCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: '#333',
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#888',
  },
  logoutButton: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#ff4444',
    marginTop: 16,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ff4444',
  },
  emptyText: {
    fontSize: 16,
    color: '#888',
  },
});